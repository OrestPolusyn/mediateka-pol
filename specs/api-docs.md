# API documentation: feature specification

Business rules are in `PRD.md`. This file refers to them and does not repeat them.

## Goal

A person who uses the API through `curl` or another HTTP client can learn every endpoint, its rules and its errors from one page, without reading the code, and can try a request there. The description stays true to the code as the API changes.

**Description** below means `docs/openapi.yaml`. **Page** means the Swagger UI page that shows it.

## Behavior

### Page

Done when:

- `/docs` shows the description to anyone, with no session.
- `/docs` is available in every environment, production included.
- A reader can log in as the demo user from the page. The login example holds the demo user's email and password, production included.
- After that login, a reader can send every described request from the page as the demo user, including the ones that change or delete data, and see the real response.
- The page opens without internet access when the server runs locally.

### Description

Done when:

- The text is in English.
- Every account and media endpoint is described as it works today. `/docs` itself is not listed.
- Every endpoint lists each error it can return out of 400, 401, 404 and 409, with an example of each. The examples quote the messages that the API returns.
- The 500 error and the errors of any request with a body, such as 400 for malformed JSON, 413 and 415, are described once, for the whole API. An endpoint lists its own 400 only if it validates its input.
- Every rule in "Business rules" in `PRD.md` that affects a request or a response, and that the fields alone do not show, has a short explanation at the endpoint it affects. For example: a rating is allowed only for a completed item.

### Staying in step with the code

Done when:

- `npm test` fails if the code and the description differ in the list of endpoints, or in a field or a constraint of a request. `/docs` is exempt.
- `npm test` fails if the description is not valid OpenAPI.
- `CLAUDE.md` tells the reader to update the description in the same change as the endpoint, and says that `npm test` does not check responses.

### Project docs

Done when:

- `README.md` gives the address `/docs`.
- "Features" in `PRD.md` has a line about the API documentation.

## Edge cases

| Case                                                         | Expected result                                                          |
| ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| The description is missing or has a syntax error             | The server does not start, and the error names the file                  |
| The description has no syntax error but is not valid OpenAPI | `npm test` fails; the server still starts                                |
| A response changes and the description does not              | `npm test` passes; the rule in `CLAUDE.md` is the only safeguard         |
| The language of the error messages changes                   | The examples change together with the code                               |
| A client wants the description as a file                     | The server offers only the page; the file is available in the repository |
| A request sent from the page changes data                    | The change is real, as with any other HTTP client                        |
| The demo user does not exist in the database                 | The page shows the 401 that the API returns at login                     |
| A request has an unknown query parameter                     | The description says that the parameter is ignored                       |
| A request body has an unknown field                          | The description says that the response is a 400                          |
| A request names another user's item                          | The description says that the response is a 404, as for a missing item   |
| The code and `PRD.md` disagree                               | The description follows the code, and the mismatch is reported to Orest  |

## Out of scope

- Changes to how existing endpoints work, including fixes for mismatches with `PRD.md`.
- Descriptions of features that do not exist yet: the filter by type, sorting by rating and clearing a rating. Each one is described in the change that adds it.
- An automatic check that response fields and status codes match the description.
- The language of the error messages, which is an open question in `PRD.md`.
- Generated API clients.
- API versions.
- A custom design for the page.

## Open questions

None.
