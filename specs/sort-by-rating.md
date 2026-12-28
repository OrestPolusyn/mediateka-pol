# Sort the list by rating: feature specification

Business rules are in `PRD.md`. This file refers to them and does not repeat them.

## Goal

A person can see their best-rated items first, without paging through the whole list to find them.

**Rating order** below means the order this feature adds. **Default order** means newest first, by the date an item was added. **Unrated** means any item with no rating: planned, in progress, or completed without a rating.

## Behavior

Done when:

- `?sort=rating` returns the list in rating order: from 5 down to 1, then the unrated items.
- Items with the same rating follow the default order among themselves. So do the unrated items.
- A list requested without `sort` keeps the default order.
- Rating order changes only the sequence: the list holds the same items and the same `totalItems` as in the default order.
- Rating order applies to the whole list, not to each page separately. While the data does not change, paging through the list shows every item exactly once.
- Rating order works with every filter of the list and without one: with the status filter today, and with the filter by type once that exists.
- `sort` accepts only one value, `rating`, given once. Anything else gives a 400.

## Edge cases

| Case                                                           | Expected result                                                                            |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Rating order with the status filter `planned`/`in_progress`    | A 200 in the default order, because every item is unrated                                  |
| Rating order with the status filter `completed`                | Rated items from 5 down to 1, then completed items with no rating                          |
| No item in the list has a rating                               | A 200 in the default order                                                                 |
| All items have the same rating                                 | A 200 in the default order                                                                 |
| A rated item stops being completed                             | Its rating is erased (see `PRD.md`), so it moves to the unrated                            |
| `sort` asks for the order from 1 up to 5                       | A 400                                                                                      |
| `sort` names another field, such as the title                  | A 400                                                                                      |
| The value of `sort` is misspelled                              | A 400                                                                                      |
| `sort` is empty: `?sort=`                                      | A 400                                                                                      |
| `sort` is repeated: `?sort=rating&sort=rating`                 | A 400                                                                                      |
| A rating changes or an item is added between two page requests | Each page shows the list as it is at that moment, so an item can appear twice or be missed |

## Out of scope

- The order from 1 up to 5.
- Sorting by other fields, such as the title or the completion date.
- A filter by rating, such as only 4 and 5.
- Remembering the chosen sort between requests.
- The filter by type itself, which is a separate task in `ROADMAP.md`.
- Keeping pages stable while the data changes.

## Open questions

None.
