FROM alpine:3.20 AS optimize
# Alpine ships ImageMagick's JPEG support as a separate package — without
# imagemagick-jpeg, every .jpg fails with "no decode delegate".
RUN apk add --no-cache imagemagick imagemagick-jpeg
COPY ./app /work

# Carousel photos are shown large (up to ~58vh, plus hover zoom) — cap long
# edge at 2400px. Archive thumbnails are tiny (130px, 1.8x on hover, 2x on
# retina) — cap at 600px. `>` means only shrink, never upscale.
# `-auto-orient` bakes in EXIF rotation before `-strip` removes all metadata
# (also drops any embedded GPS/location data). `-sampling-factor 4:2:0`
# halves colour resolution (invisible in photos, ~10-20% smaller) and
# `-interlace Plane` makes progressive JPEGs that render blurry-to-sharp.
#
# `|| exit 1` makes the build fail loudly if any photo can't be processed
# (a plain for-loop would only report the last file's result), and each
# file's before/after size is printed to the build log.
RUN cd /work/images && for f in *; do \
      [ -f "$f" ] || continue; \
      case "$f" in \
        *.jpg|*.jpeg|*.JPG|*.JPEG|*.png|*.PNG) \
          before=$(du -k "$f" | cut -f1); \
          mogrify -auto-orient -strip -resize '2400x2400>' -quality 82 \
                  -sampling-factor 4:2:0 -interlace Plane "$f" || exit 1; \
          echo "images/$f: ${before}KB -> $(du -k "$f" | cut -f1)KB" ;; \
      esac; \
    done
RUN cd /work/archive && for f in *; do \
      [ -f "$f" ] || continue; \
      case "$f" in \
        *.jpg|*.jpeg|*.JPG|*.JPEG|*.png|*.PNG) \
          before=$(du -k "$f" | cut -f1); \
          mogrify -auto-orient -strip -resize '600x600>' -quality 80 \
                  -sampling-factor 4:2:0 -interlace Plane "$f" || exit 1; \
          echo "archive/$f: ${before}KB -> $(du -k "$f" | cut -f1)KB" ;; \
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
