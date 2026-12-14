package io.github.cosmiobeans.cosmiocraft_server.files;

import com.mojang.logging.LogUtils;
import java.util.concurrent.Future;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import org.slf4j.Logger;

/**
 * The mod's single background thread. Every file the mod reads or writes while the server runs goes through it, so
 * the server thread and the network threads never wait for a disk. Its queue is bounded: when it is full, a new
 * task is dropped and counted instead of blocking the caller.
 */
public final class Writer {
    private static final Logger LOGGER = LogUtils.getLogger();

    private final int capacity;
    private final AtomicInteger pending = new AtomicInteger();
    private final AtomicLong dropped = new AtomicLong();
    private final ScheduledThreadPoolExecutor executor;

    public Writer(String threadName, int capacity) {
        this.capacity = capacity;
        this.executor = new ScheduledThreadPoolExecutor(1, task -> {
            Thread thread = new Thread(task, threadName);
            thread.setDaemon(true);
            thread.setPriority(Thread.NORM_PRIORITY - 1);
            return thread;
        });
        executor.setContinueExistingPeriodicTasksAfterShutdownPolicy(false);
        executor.setExecuteExistingDelayedTasksAfterShutdownPolicy(false);
    }

    /** Queues a task; false when the queue was full and the task was dropped. Never blocks. */
    public boolean submit(Runnable task) {
        if (pending.incrementAndGet() > capacity) {
            pending.decrementAndGet();
            dropped.incrementAndGet();
            return false;
        }
        try {
            executor.execute(() -> {
                try {
                    task.run();
                } catch (Throwable t) {
                    LOGGER.warn("CosmioCraft server tools: a background task failed", t);
                } finally {
                    pending.decrementAndGet();
                }
            });
            return true;
        } catch (RejectedExecutionException e) {
            pending.decrementAndGet();
            dropped.incrementAndGet();
            return false;
        }
    }

    /** Runs a task now and then every period, on the writer thread. */
    public Future<?> every(long period, TimeUnit unit, Runnable task) {
        return executor.scheduleWithFixedDelay(() -> {
            try {
                task.run();
            } catch (Throwable t) {
                LOGGER.warn("CosmioCraft server tools: a periodic task failed", t);
            }
        }, 0, period, unit);
    }

    /** Waits up to the timeout until every queued task has run. */
    public boolean awaitIdle(long timeoutMillis) {
        long deadline = System.currentTimeMillis() + timeoutMillis;
        while (pending.get() > 0) {
            if (System.currentTimeMillis() > deadline) {
                return false;
            }
            try {
                Thread.sleep(20);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
        return true;
    }

    /** Runs the queued tasks, then stops the thread. */
    public void close(long timeoutMillis) {
        executor.shutdown();
        try {
            executor.awaitTermination(timeoutMillis, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    public int pending() {
        return pending.get();
    }

    public long dropped() {
        return dropped.get();
    }
}
