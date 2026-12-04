# `sam build` calls this target (template.yaml, BuildMethod: makefile) with
# ARTIFACTS_DIR, the folder uploaded to Lambda. Needs `npm ci` first.
# Only lambda.js, its source map and the licenses end up there: see
# scripts/bundle-lambda.mjs.
build-AiWrapperFunction:
	npm run build
	node scripts/bundle-lambda.mjs "$(ARTIFACTS_DIR)"
