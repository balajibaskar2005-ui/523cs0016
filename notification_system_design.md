Campus Notification System Design

Stage 2: Storage Strategy & Scalability
Database Choice

For this system, I would go with PostgreSQL. Even though NoSQL databases are commonly used for notification systems, this use case requires reliable filtering by student_id along with consistent ordering by timestamp. A relational database handles these kinds of structured queries very efficiently and gives more predictable performance as the data grows.

Scalability Approach

Since the system may eventually store millions of notifications, scaling cannot rely only on increasing server size. Instead, I’d use horizontal sharding based on a hash of student_id.

This approach ensures that all notifications for a particular student are stored on the same shard, which avoids expensive cross-shard queries and keeps lookups fast.

During high-traffic periods like placement season, read traffic can spike heavily. To manage that, I’d introduce read replicas so dashboard and notification-view requests are handled separately from the main write database. This reduces load on the primary server and improves overall responsiveness.

Stage 3: Performance Bottleneck & Indexing
Identifying the Bottleneck

The biggest concern with the current setup is query performance. With millions of rows in the notifications table, searching for unread notifications of a specific student without proper indexing would force the database to scan large portions of the table repeatedly.

That kind of sequential scan becomes extremely expensive in terms of CPU and response time as the dataset grows.

Optimization Using Composite Indexing

To solve this, I would create a composite index like this:

CREATE INDEX idx_notif_student_status 
ON notifications (student_id, is_read, created_at DESC);

The order of columns is important here.

First, the database filters records by student_id
Then it narrows them further using the is_read flag
Finally, the results are already sorted by latest notification time

This significantly reduces query time for the most common dashboard operations.

I would also avoid adding unnecessary indexes on every column because excessive indexing increases write overhead. Since notifications may be inserted in bulk during announcements or placement drives, keeping write performance healthy is equally important.

Stage 5: High-Volume Dispatch Redesign
Problem with the Current Approach

The current notification-sending logic appears to be fully synchronous. That creates a major reliability issue when sending notifications to thousands of students.

For example, if an email fails midway through a batch or the SMTP provider starts rate-limiting requests, the entire process could slow down, stop unexpectedly, or leave many students without notifications.

Improved Architecture

Instead of handling everything directly in the request cycle, I would move to an event-driven architecture.

When HR clicks “Send Notification,” the backend should simply create a bulk job and push it into a Redis-backed queue system such as BullMQ. The API can immediately return a 202 Accepted response, confirming that the request has been received successfully.

Separate background workers would then process these jobs asynchronously in smaller batches.

Benefits:
This design provides much better scalability and reliability.
-Failed jobs can automatically retry
-Worker crashes won’t lose notifications
-The HR dashboard remains responsive
-Large notification campaigns can be processed smoothly without blocking the main application