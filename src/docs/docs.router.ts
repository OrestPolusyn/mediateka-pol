import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { DESCRIPTION_FILE, loadDescription } from "./description.ts";

// Loaded on import, so that the server does not start with a broken file.
const description = loadDescription(DESCRIPTION_FILE);

export const docsRouter = Router();

// Only the files that the page needs. The swagger-ui-dist folder also holds its
// own index.html, which shows the Petstore API. "/" redirects /docs to /docs/.
docsRouter.get(
  [
    "/",
    "/swagger-ui.css",
    "/swagger-ui-bundle.js",
    "/swagger-ui-standalone-preset.js",
    "/swagger-ui-init.js",
    "/favicon-32x32.png",
    "/favicon-16x16.png",
  ],
  swaggerUi.serve,
);
docsRouter.get(
  "/",
  swaggerUi.setup(description, {
    customSiteTitle: "mediateka-api",
    // The "Authorize" form cannot set an HttpOnly cookie. Readers log in with
    // POST /auth/login instead.
    customCss:
      ".swagger-ui .auth-wrapper, .swagger-ui .authorization__btn { display: none }",
    // Keep the page from calling the online validator.
    swaggerOptions: { validatorUrl: null },
  }),
);
