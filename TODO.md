- Currently the stremio plugin is broken due to an oversight of how meta should be persisted
- Consider the case, handler1 returns { ids: ["kitsu:1", "imdb:tt1"] } then handler2 returns { ids: ["kitsu:2", "imdb:tt1"] }, this can happen because of seasons, spinoffs, deluxe editions you name it

- Because these entries have conflicting ids the current impl will try to merge them into one, but there are huge problems with this, consider the following:
    - If handler1 return meta with poster A and handler 2 poster B, which one should we render?
        - Override with poster B: when user scrolls back the poster will be changed, this may happen when the user is still scrolling
        - Keep poster A for both: The posters and other data will depend on the first handler that fetched the data consider the following:
            - User has handler1 setup to give raiting in the posters, and handler2 doesn't, using overriding the posters and other data will leak across
        - Don't render the entry from handler2 since handler1 already showed it:
            - One handler may be for popular, other for horror, movie may be in 2 categories and handlers at the same time so this is not an option

- Other things that need to be completed for the next version bump
    - Deduplication, caching and page size handling across all catalog and meta handlers
    - Update DECISIONS.md

- Due to this the following changes seem good
    - Deduplication and other stuff such as storing cache and other stuff will be done in internal-core with decorator for catalog and meta
        - How will catalog handle deduplication and other stuff
            - There will a key generated from the sorted ids and the handler-id, for ex anilist-catalog::kitsu:1,imdb:tt1
                - With this impl entries such as { ids: ["kitsu:1", "imdb:tt1"] }, { ids: ["kitsu:2", "imdb:tt1"] } will stay separate and when it comes to catalog even if 2 catalogs return the same exact entry they won't be deduplicated
                - When it comes to Meta I.E to be persisted, instead of persisting it by anilist-catalog::kitsu:1,imdb:tt1 it will be persisted by kitsu:1,imdb:tt1
                    - If the user persists media with the same ids from handler1 and then from handler2, it should override the one from handler1 with handler2, and in the future be asked like in playnite, NOTE this should be a full override to make everything consistent by default or ask like in playnite for which fields!
        - How will other things such as pagination be handled?
            - Stremio plugin has most of the logic for deduplication, retries, realSkip and other stuff, in the decorator we can do that
                - Perhaps also make it so that the cache doesn't refresh if you go from page 5 to page 0? needs some thinking and research
    - Perhaps create a small api to generate this id in the sdk? a single function which takes ids and optionally an handler?
    - IDStorage may have to be retired
    - Perhaps make \*Storage Generic as in class <T extends StorageData> same for the functions inside it, that way the StorageData may be broadened (or reduced but that sounds like bad idea) based on the needs
    - Perhaps add separate catalog and media storage impl with a type that is returned for both, but most importantly do this to add an index, this needs to be researched whether its good idea to expose those

2nd

- Meta handler should reject incomplete/invalid entries, I.E if it cant find enough data to construct Meta from the catalog and from the returned CreateMeta, do this in the meta decorator thingy
- Fix the meta handler
- Very simple visualization for meta
