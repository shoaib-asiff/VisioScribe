FROM python:3.10-slim

WORKDIR /app

COPY Model_Backend/requirements.txt ./Model_Backend/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu -r ./Model_Backend/requirements.txt

COPY Model_Backend ./Model_Backend
COPY Model_Trainer/captiongenerator_model.py ./Model_Trainer/captiongenerator_model.py
COPY monitoring ./monitoring
COPY data ./data

ENV PORT=5001
EXPOSE 5001

CMD ["python", "Model_Backend/app.py"]
