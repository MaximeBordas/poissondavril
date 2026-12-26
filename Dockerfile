FROM golang:1.27-alpine AS fabrique
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o /poisson .

FROM alpine:3
RUN apk add --no-cache tzdata
ENV TZ=Europe/Paris POISSON_EN_LIGNE=1 POISSON_DOSSIER=/donnees
COPY --from=fabrique /poisson /poisson
# /donnees doit être un disque permanent : sans lui, tout est perdu à chaque redémarrage
VOLUME /donnees
EXPOSE 8080
CMD ["/poisson"]
