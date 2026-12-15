mergeInto(LibraryManager.library, {
  ReadTide: function(ptr, count) {
    var frame = window.frameTide();
    if (!frame || frame.length !== count) return 0;
    HEAPF32.set(frame, ptr >>> 2);
    return 1;
  }
});
