FROM node:26.15.1-bookworm@sha256:6b66aa7127c32ec7d85f8848f27144d574d5a8dae9616489ade726b912329eae AS builder
RUN apt-get update && apt-get install -y jq
# global installs need root permissions, so have to happen before we switch to
# the node user
RUN --mount=type=bind,source=package.json,target=/tmp/package.json \
    npm i -g "pnpm@$(node -p 'require("/tmp/package.json").packageManager.split("@")[1]')"
# TODO(o11y): re-enable Sentry source maps + release marking in a follow-up PR
# (needs a stable release-id scheme). See .scratchpad/o11y-cutover-review-2026-07-10.md
# RUN npm i -g @sentry/cli@3.6.0
# node images create a non-root user that we can use
USER node
WORKDIR /home/node/build

COPY --chown=node:node *.* .
COPY --chown=node:node api/ api/
COPY --chown=node:node packages/ packages/
COPY --chown=node:node tools/ tools/
COPY --chown=node:node curriculum/ curriculum/
# TODO: AFAIK it's just the intro translations. Those should be folded into the
# curriculum and then we can remove this.
COPY --chown=node:node client/ client/

RUN pnpm config set --location=project dedupe-peer-dependents false
# While we want to ignore scripts generally, we do need to generate the prisma
# client.
RUN pnpm install --frozen-lockfile --ignore-scripts
RUN cd api && pnpm prisma generate

# The api needs to source curriculum.json and the build process relies on the
# following env vars.
ARG SHOW_UPCOMING_CHANGES=false
ENV SHOW_UPCOMING_CHANGES=$SHOW_UPCOMING_CHANGES
ARG CURRICULUM_LOCALE=english
ENV CURRICULUM_LOCALE=$CURRICULUM_LOCALE

RUN pnpm turbo -F=@freecodecamp/api build

# TODO(o11y): re-enable in the source-maps follow-up PR
# RUN sentry-cli sourcemaps inject api/dist

FROM node:26.15.1-bookworm@sha256:6b66aa7127c32ec7d85f8848f27144d574d5a8dae9616489ade726b912329eae AS deps
RUN apt-get update && apt-get install -y jq

WORKDIR /home/node/build
COPY --chown=node:node pnpm*.yaml .
COPY --chown=node:node package.json .
COPY --chown=node:node api/ api/
COPY --chown=node:node packages/ packages/
RUN npm i -g "pnpm@$(node -p 'require("./package.json").packageManager.split("@")[1]')"

# Weirdly this config does not seem necessary for the new api (the same number
# of deps are installed in both cases), but I'm including it just for
# consistency.
RUN pnpm config set --location=project dedupe-peer-dependents false
RUN pnpm install --prod --ignore-scripts -F=api -F=packages/shared --frozen-lockfile
RUN cd api && pnpm dlx prisma@$(jq -r '.devDependencies.prisma' < package.json) generate

FROM node:26.15.1-bookworm@sha256:6b66aa7127c32ec7d85f8848f27144d574d5a8dae9616489ade726b912329eae
# The api reads this flag at runtime too (api/src/utils/env.ts), and ENV does
# not carry over from the builder stage.
ARG SHOW_UPCOMING_CHANGES=false
ENV SHOW_UPCOMING_CHANGES=$SHOW_UPCOMING_CHANGES
USER node
WORKDIR /home/node/fcc
COPY --from=builder --chown=node:node /home/node/build/api/dist/ ./
COPY --from=builder --chown=node:node /home/node/build/api/package.json api/
COPY --from=builder --chown=node:node /home/node/build/curriculum/generated/curriculum.json curriculum/generated/
COPY --from=builder --chown=node:node /home/node/build/packages/ packages/

COPY --from=deps --chown=node:node /home/node/build/node_modules/ node_modules/
COPY --from=deps --chown=node:node /home/node/build/api/node_modules/ api/node_modules/

CMD ["node", "api/src/server.js"]
