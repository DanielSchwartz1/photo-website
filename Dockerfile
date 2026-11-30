FROM alpine:3.20 AS optimize
RUN apk add --no-cache imagemagick
COPY ./app /work

# Carousel photos are shown large (up to ~58vh, plus hover zoom) — cap long
# edge at 2400px. Archive thumbnails are tiny (130px, 1.8x on hover, 2x on
# retina) — cap at 600px. `>` means only shrink, never upscale.
# `-auto-orient` bakes in EXIF rotation before `-strip` removes all metadata
# (also drops any embedded GPS/location data). `-sampling-factor 4:2:0`
# halves colour resolution (invisible in photos, ~10-20% smaller) and
# `-interlace Plane` makes progressive JPEGs that render blurry-to-sharp.
RUN cd /work/images && for f in *; do \
      [ -f "$f" ] || continue; \
      case "$f" in \
        *.jpg|*.jpeg|*.JPG|*.JPEG|*.png|*.PNG) \
          mogrify -auto-orient -strip -resize '2400x2400>' -quality 82 \
                  -sampling-factor 4:2:0 -interlace Plane "$f" ;; \
      esac; \
    done
RUN cd /work/archive && for f in *; do \
      [ -f "$f" ] || continue; \
      case "$f" in \
        *.jpg|*.jpeg|*.JPG|*.JPEG|*.png|*.PNG) \
          mogrify -auto-orient -strip -resize '600x600>' -quality 80 \
                  -sampling-factor 4:2:0 -interlace Plane "$f" ;; \
      esac; \
    done

FROM nginx:alpine
COPY --from=optimize /work /usr/share/nginx/html
RUN for dir in images archive; do \
      cd "/usr/share/nginx/html/$dir" && \
      rm -f .gitkeep && \
      { printf '['; first=1; for f in *; do \
          [ -f "$f" ] || continue; \
          case "$f" in images.json|captions.json) continue ;; esac; \
          if [ "$first" = 1 ]; then first=0; else printf ','; fi; \
          printf '"%s"' "$f"; \
        done; printf ']'; } > images.json && \
      cd /usr/share/nginx/html; \
    done
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
