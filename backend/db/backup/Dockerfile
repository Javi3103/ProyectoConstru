FROM postgres:16-alpine
COPY respaldar.sh entrypoint.sh /usr/local/bin/
RUN sed -i 's/\r$//' /usr/local/bin/respaldar.sh /usr/local/bin/entrypoint.sh \
 && chmod +x /usr/local/bin/respaldar.sh /usr/local/bin/entrypoint.sh
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
