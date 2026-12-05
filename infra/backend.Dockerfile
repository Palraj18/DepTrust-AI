FROM python:3.11-slim@sha256:7032841967d07aa3353905945dc186901c89b6b319c61425f4439f677a4a8a34 AS dependencies
ENV VIRTUAL_ENV=/opt/venv
ENV PATH=/opt/venv/bin:$PATH
RUN python -m venv /opt/venv
COPY backend/requirements.lock.txt /tmp/requirements.lock.txt
RUN pip install --no-cache-dir --only-binary=:all: -r /tmp/requirements.lock.txt
COPY backend/requirements-container.lock.txt /tmp/requirements-container.lock.txt
# Include Linux-only transitive dependencies without changing frozen ML versions.
RUN pip install --no-cache-dir --only-binary=:all: -r /tmp/requirements-container.lock.txt && pip check

FROM python:3.11-slim@sha256:7032841967d07aa3353905945dc186901c89b6b319c61425f4439f677a4a8a34 AS runtime
ENV PATH=/opt/venv/bin:$PATH PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 NUMEXPR_NUM_THREADS=1
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 libstdc++6 && rm -rf /var/lib/apt/lists/* && useradd --uid 10001 --create-home app
COPY --from=dependencies /opt/venv /opt/venv
WORKDIR /app
COPY backend /app/backend
COPY research/results /app/research/results
COPY research/phase6 /app/research/phase6
COPY research/phase6_1 /app/research/phase6_1
COPY research/phase9/summary.json /app/research/phase9/summary.json
COPY research/phase9_1/results.json /app/research/phase9_1/results.json
COPY research/phase9_1/npm_results.json /app/research/phase9_1/npm_results.json
COPY research/phase9_1/shap.json /app/research/phase9_1/shap.json
COPY research/phase9_1/holdout_gate.json /app/research/phase9_1/holdout_gate.json
COPY research/phase9_1/acquisition.json /app/research/phase9_1/acquisition.json
COPY research/phase9_1/frozen_selection.json /app/research/phase9_1/frozen_selection.json
RUN mkdir -p /app/.runtime/inputs && chown -R app:app /app/.runtime && chmod 700 /app/.runtime/inputs
USER 10001:10001
EXPOSE 8000
CMD ["python","-m","uvicorn","backend.app.main:app","--host","0.0.0.0","--port","8000","--no-proxy-headers","--no-access-log"]
