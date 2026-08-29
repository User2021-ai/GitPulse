# GitPulse is a static site (HTML5, vanilla CSS3, ES Modules, vanilla JS) —
# no build step or bundler is needed, so we just serve the files with nginx.
FROM nginx:alpine

# Remove the default nginx welcome page
RUN rm -rf /usr/share/nginx/html/*

# Copy the static site into nginx's web root
COPY index.html /usr/share/nginx/html/
COPY src/ /usr/share/nginx/html/src/
COPY styles/ /usr/share/nginx/html/styles/

# Serve ES modules and other static assets with correct SPA-friendly routing
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
