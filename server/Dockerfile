FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.ts redis.ts tsconfig.json ./

ENV PORT=4000
EXPOSE 4000

CMD ["npm", "start"]
