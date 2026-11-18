# Base image Python 3.11 slim
FROM python:3.11-slim

WORKDIR /app

# Install dependensi sistem untuk geos/gdal/networkx jika diperlukan
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements dan install
COPY Azriel/Perangkat-Lunak-Optimasi-Logistik-MBG-main/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy source code dan data
COPY Azriel/Perangkat-Lunak-Optimasi-Logistik-MBG-main/ ./

# Expose port default Streamlit
EXPOSE 8501

# Konfigurasi Streamlit tanpa CORS warning untuk embedding iframe
ENV STREAMLIT_SERVER_PORT=8501
ENV STREAMLIT_SERVER_ADDRESS=0.0.0.0
ENV STREAMLIT_SERVER_HEADLESS=true
ENV STREAMLIT_SERVER_ENABLE_CORS=false
ENV STREAMLIT_SERVER_ENABLE_XSRF_PROTECTION=false

CMD ["streamlit", "run", "dashboard_ta.py", "--server.port=8501", "--server.address=0.0.0.0"]
