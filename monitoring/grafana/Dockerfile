FROM grafana/grafana:11.2.0

COPY provisioning/datasources/prometheus.aws.yml /etc/grafana/provisioning/datasources/prometheus.yml
COPY provisioning/dashboards/dashboards.yml /etc/grafana/provisioning/dashboards/dashboards.yml
COPY dashboards/visioscribe_monitoring.json /var/lib/grafana/dashboards/visioscribe_monitoring.json

ENV PROMETHEUS_URL=http://localhost:9090 \
    GF_SECURITY_ADMIN_USER=admin \
    GF_SECURITY_ADMIN_PASSWORD=admin \
    GF_USERS_ALLOW_SIGN_UP=false \
    GF_DASHBOARDS_DEFAULT_HOME_DASHBOARD_PATH=/var/lib/grafana/dashboards/visioscribe_monitoring.json

EXPOSE 3000
