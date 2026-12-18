#!/bin/sh
set -eu

# Render supplies a URI with credentials. JDBC takes its credentials separately.
if [ -n "${RENDER_DATABASE_URL:-}" ]; then
  : "${DB_USER:?missing Render database user}" "${DB_PASSWORD:?missing Render database password}"
  export DB_URL="jdbc:postgresql://${RENDER_DATABASE_URL##*@}"
  unset RENDER_DATABASE_URL
fi

exec java -jar /app/waymark.jar
