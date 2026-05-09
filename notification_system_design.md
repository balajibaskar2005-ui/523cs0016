# Campus Notification System Design


## Stage 1: API Design & Real-time Strategy

### Core Actions
* **Fetch Notifications:** Retrieve all alerts for the logged-in student.
* **Mark as Read:** Update the status of a specific alert to organize the inbox.
* **Real-time Push:** Deliver instant updates via WebSockets.

### API Endpoints
* **GET `/notifications`**
    * **Headers:** `Authorization: Bearer <token>`
* **PATCH `/notifications/:id/read`**
    * **Payload:** `{ "isRead": true }`


## Stage 2: Storage Strategy & Scalability

### Database Choice
I recommend **PostgreSQL**. It provides reliable filtering by `student_id` and consistent ordering by `timestamp`. Its relational nature handles structured notification data more predictably than NoSQL as the system grows.

### Scalability Approach
* **Horizontal Sharding:** Partition data based on a hash of `student_id` to ensure all data for a student resides on a single shard.
* **Read Replicas:** Deploy replica databases to offload high-volume `GET` traffic during peak placement seasons.

---

## Stage 3: Performance Bottleneck & Indexing

### The Bottleneck
Without indexing, a query for unread notifications triggers a **Full Table Scan**. On a table with 5,000,000 rows, this results in high latency and CPU exhaustion.

### The Solution: Composite Indexing
```sql
CREATE INDEX idx_notif_student_status 
ON notifications (student_id, is_read, created_at DESC); mpact: This reduces the lookup complexity from $O(N)$ to $O(\log N)$, allowing the database to jump directly to the relevant, pre-sorted records.

Stage 4: Overwhelmed Database Solution
Solution: Redis Caching Layer
Strategy: Cache the "Unread Count" and "Recent Notifications" in memory.

Invalidation: Use a Cache-Aside pattern where Redis keys are purged/updated immediately when a notification is marked as read or a new one is sent.

Benefit: Massive reduction in Database IOPS and sub-millisecond response times.

Stage 5: High-Volume Dispatch Redesign
The Problem
Synchronous loops crash if one email fails. This is unreliable for 50,000+ students.

The Solution: Task Queues
I propose an Event-Driven Architecture using BullMQ or RabbitMQ.

Producer: HR action adds jobs to a Redis-backed queue.

Consumer: Background workers process emails in batches.

Resilience: Automatic retries for failed emails and persistent job storage.

Stage 6: Priority Inbox ImplementationScoring LogicPriority = (TypeWeight * 0.7) + (RecencyScore * 0.3)Weights: Placement (3), Result (2), Event (1).EfficiencyI would implement a Min-Heap of size 10. This maintains the top 10 highest-priority items with a maintenance cost of only $O(\log 10)$ per update, ensuring the "Priority Inbox" remains fast regardless of volume.
