1. Check the catalog state, does it hold the selected items and enough of them? if so return
    - Use sync catalog state first perhaps to retrieve the catalog state or something else, may be good idea to keep catalogState in memory to make this sync, and in future only parts of it perhaps?
    - For now one catalog state should be good enough, in the future multiple can be added for better caching working based on LIFO, this will allow scrolling by one handler but not by multiple to work sync and fast (for existing data I.E scrolling back)
    - Identifier for catalog state needs to be added? perhaps in the catalog state itself or with a key? key is better for future proofing (I.E if there are a lot which I doubt but still)

2. If catalog state does not contain enough items try to fetch, insert in catalog state and if there are enough, first persist the new catalog state then return

3. If there are not enough items but new items were retrieved first persist catalog state then return the requested items
