import { Chat } from "../models/chat.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiRespnse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../utils/cloudinary.js";
import FormData from "form-data";
import fs from "fs";
import fetch from "node-fetch";
import { LLMModel } from "../utils/openRouter.js";
import {
  chatsCreatedTotal,
  dependencyDurationSeconds,
  dependencyErrorsTotal,
} from "../utils/metrics.js";

export const addChat = asyncHandler(async (req, res) => {
  const image = req?.file?.path;
  if (!image) throw new ApiError(400, "Image Must be Required");

  const form = new FormData();
  form.append("image", fs.createReadStream(image));
  const endModelTimer = dependencyDurationSeconds.startTimer({
    dependency: "model_api",
  });
  let caption;
  try {
    const captionResp = await fetch(`${process.env.MODEL_API}/caption`, {
      method: "POST",
      body: form,
    });
    caption = await captionResp.json();
  } catch (err) {
    dependencyErrorsTotal.inc({ dependency: "model_api" });
    throw err;
  } finally {
    endModelTimer();
  }
  if (caption.status != 200) {
    dependencyErrorsTotal.inc({ dependency: "model_api" });
    throw new ApiError(400, "Caption Must be Required");
  }

  const endOpenRouterTimer = dependencyDurationSeconds.startTimer({
    dependency: "openrouter",
  });
  const LLMResponse = await LLMModel(
    `Rewrite this image description into a single vivid, natural, concise sentence. Output ONLY the final caption sentence with no introductory text, quotes, bullet points, or multiple options: ${caption?.caption}`
  );
  endOpenRouterTimer();
  const enhancedCaption = LLMResponse?.choices?.[0]?.message?.content;
  if (!enhancedCaption) {
    dependencyErrorsTotal.inc({ dependency: "openrouter" });
  }

  const endCloudinaryTimer = dependencyDurationSeconds.startTimer({
    dependency: "cloudinary",
  });
  const cloudImage = await uploadToCloudinary(image);
  endCloudinaryTimer();
  if (!cloudImage) {
    dependencyErrorsTotal.inc({ dependency: "cloudinary" });
    throw new ApiError(500, "Unable to Upload Image on Cloudinary");
  }

  fetch(`${process.env.MODEL_API}/update-dataset`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url: cloudImage?.url,
    }),
  })
    .then(() => {
      console.log("Database Updated Successfully");
    })
    .catch(() => {
      dependencyErrorsTotal.inc({ dependency: "model_api_dataset_sync" });
      console.log("Error in Updating Database");
    });

  const chat = await Chat.create({
    name: req?.file?.filename,
    caption:
      (enhancedCaption ? enhancedCaption.replaceAll("*", "").trim() : "") ||
      caption?.caption,
    image: cloudImage?.url,
    owner: req?.user?._id || null,
  });
  if (!chat) throw new ApiError(500, "Unable to Create Chat");
  if (req?.user?._id) {
    const user = await User.findByIdAndUpdate(
      req?.user?._id,
      {
        $addToSet: { history: chat?._id },
      },
      {
        new: true,
      }
    );
    if (!user) throw new ApiError(500, "Unable to Update User History");
  }
  chatsCreatedTotal.inc({
    user_type: req?.user?._id ? "authenticated" : "guest",
  });
  res.status(200).json(new ApiResponse(200, "Chat is Created", chat));
});

export const viewChat = asyncHandler(async (req, res) => {
  let { chatID } = req?.params;
  chatID = chatID?.trim();

  if (!chatID) throw new ApiError(400, "Chat ID Must be Required");

  const chat = await Chat.findOne({
    _id: chatID,
    owner: req?.user?._id || null,
  }).select("-owner");
  if (!chat) throw new ApiError(404, "Chat Not Found");

  res
    .status(200)
    .json(new ApiResponse(200, "Chat is Successfully Fetched", chat));
});

export const deleteChat = asyncHandler(async (req, res) => {
  let { chatID } = req?.params;
  chatID = chatID?.trim();
  if (!chatID) throw new ApiError(400, "Chat ID Must be Required");

  const chat = await Chat.findOne({ _id: chatID, owner: req?.user?._id });
  if (!chat) throw new ApiError(404, "Chat not Found");

  if (!(await deleteFromCloudinary(chat.image)))
    throw new ApiError(500, "Unable to Delete Image");

  const deletedChat = await Chat.findByIdAndDelete(chatID);
  if (!deletedChat) throw new ApiError(500, "Unable to Delete Chat");

  const user = await User.findByIdAndUpdate(
    req?.user?._id,
    {
      $pull: { history: chatID },
    },
    {
      new: true,
    }
  );
  if (!user) throw new ApiError(500, "Unable to Update User History");

  res.status(200).json(new ApiResponse(200, "Chat SuccessFully Deleted"));
});
