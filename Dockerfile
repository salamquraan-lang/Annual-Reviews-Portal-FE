# Frontend image: builds the React app, then serves it with nginx.
# nginx also forwards /api to the backend (BACKEND_URL), so the browser talks to one site and the
# refresh cookie (SameSite=Strict, Path=/api/auth) keeps working.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY deploy/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
