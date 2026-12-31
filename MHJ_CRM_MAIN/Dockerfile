#FROM node:18.15.0-alpine3.17 AS build-stage
FROM node:24.6.0-alpine3.22 AS build-stage

# make the 'app' folder the current working directory
WORKDIR /app

# copy both 'package.json' and 'package-lock.json' (if available)
COPY ./package*.json ./

# install project dependencies
RUN npm ci --no-audit --no-fund

# copy project files and folders to the current working directory (i.e. 'app' folder)
COPY . .

# build app for production with minification
# naikkan batas heap Node agar build tidak "JavaScript heap out of memory"
ENV NODE_OPTIONS=--max-old-space-size=6144
# BUILD_MODE=idm untuk klien IDM (butuh file .env.idm)
ARG BUILD_MODE=production
# vite dipanggil langsung: lewat run-s argumen --mode terpecah jadi "vite build idm"
RUN npm run type-check && npx vite build --mode $BUILD_MODE

FROM nginx AS production-stage
EXPOSE 3000
RUN mkdir /app
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build-stage /app/dist /app
