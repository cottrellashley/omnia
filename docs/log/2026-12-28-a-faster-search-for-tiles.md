# A faster search for tiles

28 December 2026. For [change 0009](../changes/0009-the-brain.md) and [change 0010](../changes/0010-the-loader.md).

The search for the tiles that a picture shows does less for the same answer. A tile that lies wholly in the picture is no longer asked about again for each tile in it, and tiles that meet share their corners. Whether a picture would show too many tiles is mostly known from the level over its own. In a journey through each tiny world a plan and the longest part of the order of loading took 0.9 to 1.1 ms in the middle case and 1.9 to 2.2 ms for 95 of 100 pictures. Just before it was 1.0 to 1.4 and 2.3 to 3.0 ms, because the order had begun to go by how sharp each globe is read. These are times on a machine in the cloud, and no laptop has measured them. Decision note [D-0160](../decisions/0160-the-order-of-loading-in-parts.md) has the numbers.
