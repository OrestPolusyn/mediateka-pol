# mediateka-api: product requirements

## Product

A REST API that keeps a personal list of books, movies, series and games: what a person plans to finish, is in the middle of, or has completed, and how they rated it.

It is a learning project with fictional data. Its users are people who track their own media through `curl` or another HTTP client. There is no frontend, and none is planned.

## Features

- **Account:** register, log in, log out, see the current user.
- **Media items:** create, view, update and delete an item with a title, a type and a status, plus a rating once it is completed.
- **List:** page through your own items, newest first or sorted by rating, and filter them by status.
- **API documentation:** a page at `/docs`, open to everyone, that describes every endpoint and sends requests, for example as the demo user.

## Business rules

### Accounts and privacy

- Registration is open to everyone and logs the user in.
- One account per email; letter case is ignored.
- A password has at least 8 characters.
- A session lasts 7 days from login and is not extended by use. Logging out ends only the current session.
- Lists are always private. Another user's item looks the same as one that does not exist.

### Media items

- The type is `book`, `movie`, `series` or `game`.
- The status is `planned` (the default), `in_progress` or `completed`. An item can move between any two.
- A title has 1–100 characters after trimming.
- Duplicates are allowed: remakes can share a title and a type.
- Deleting an item is permanent.

### Completion and rating

- A rating is a whole number from 1 to 5, is optional, and is allowed only for a completed item.
- The server sets the completion date at the moment an item becomes completed. The user cannot enter or edit it.
- The completion date stays the same while the item remains completed.
- When an item stops being completed, its rating and completion date are erased. Completing it again sets a new date.

### List

- A page has 20 items by default and at most 100.
- Sorting by rating goes from 5 down to 1, then the items without a rating. Items with the same rating, and items without one, are newest first.

## Agreed changes, not implemented yet

- **Clear a rating:** the user can remove the rating of a completed item and keep it completed. Today `rating: null` gives a 400.
- **Filter by type:** the list can be filtered by type, alone or together with status. Today `?type=` is ignored.

## Out of scope

- A frontend.
- Password recovery and account deletion.
- More statuses, such as "dropped" or "on hold".
- A history of repeated completions.
- Search and extra fields such as author, year or notes.
- A trash bin for deleted items.

## Open questions

- **Error messages:** they are in English today. Is that the required language?
- **Constraints:** are there changes that must not be made, or requirements for handing the project in?
