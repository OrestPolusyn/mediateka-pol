# Filter the list by type: feature specification

Business rules are in `PRD.md`. This file refers to them and does not repeat them.

## Goal

A person can see only their books, movies, series or games, without paging through the whole list to find them.

**Matching items** below means the person's own items that have the requested type and, if a status is requested too, that status.

## Behavior

Done when:

- `?type=<type>` returns only the matching items, for each of the four types in `PRD.md`.
- `type` and `status` work together: an item is listed only if it matches both.
- A list requested without `type` shows items of all types.
- The filter keeps the order of the list: newest first, or by rating with `sort=rating`.
- `totalItems` and `totalPages` count only the matching items.
- `type` accepts one of the four types, given once. Anything else gives a 400 with an error for the `type` field.

## Edge cases

| Case                                                                        | Expected result                                                                            |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| The person has no items of this type                                        | A 200 with empty `items`, `totalItems: 0` and `totalPages: 0`                              |
| The person has items of this type, but none with the requested status       | The same                                                                                   |
| Only other users have items of this type                                    | The same                                                                                   |
| The type does not exist: `?type=podcast`                                    | A 400                                                                                      |
| The type is misspelled: `?type=boook`                                       | A 400                                                                                      |
| The letter case differs: `?type=Book`                                       | A 400                                                                                      |
| `type` is empty: `?type=`                                                   | A 400                                                                                      |
| `type` is repeated, with the same or another value: `?type=book&type=movie` | A 400                                                                                      |
| The parameter name is misspelled: `?types=book`                             | A 200 with the unfiltered list, as for any unknown parameter                               |
| `page` is greater than `totalPages`: `?type=book&page=5` with 3 books       | A 200 with empty `items`; the totals still count the matching items                        |
| `type` and another parameter are both invalid: `?type=podcast&page=0`       | A 400 with an error for each invalid parameter                                             |
| An item is added, deleted or given another type between two page requests   | Each page shows the list as it is at that moment, so an item can appear twice or be missed |

## Out of scope

- Several types in one request.
- Excluding a type, such as everything except games.
- The number of items for each type.
- Sorting by type.
- New types.
- Remembering the chosen filter between requests.
- An error for an unknown query parameter.
- Keeping pages stable while the data changes.

## Open questions

None.
