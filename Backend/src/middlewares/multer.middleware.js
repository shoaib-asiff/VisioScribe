import fs from "fs";
import path from "path";
import multer from "multer";

const TEMP_DIR = "./public/temp";
fs.mkdirSync(TEMP_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
    cb(null, TEMP_DIR);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname || "").replace(/[^a-zA-Z0-9.]/g, "") || ".jpg";
    const base = path
      .basename(file.originalname || "upload", path.extname(file.originalname || ""))
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 48) || "upload";
    cb(null, `${Date.now()}-${base}${ext}`);
  },
});

export const uploader = multer({
  storage,
  limits: {
    fileSize: 15 * 1024 * 1024,
  },
});