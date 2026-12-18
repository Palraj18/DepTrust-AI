FROM backend
ENV DEPTRUST_SERVICE=worker
CMD ["celery","-A","backend.app.jobs.tasks:celery_app","worker","--pool=solo","--concurrency=1","--loglevel=WARNING","--without-gossip","--without-mingle"]
