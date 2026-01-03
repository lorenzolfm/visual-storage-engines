export interface LogEntry {
    offset: number;
    key: string;
    value: string;
    timestamp: number;
}

export interface HashIndexEntry {
    key: string;
    offset: number;
}

export class LogDatabase {
    private log: LogEntry[] = [];
    private hashIndex: Map<string, number> = new Map();
    private currentOffset: number = 0;

    set(key: string, value: string): void {
        const entry: LogEntry = {
            offset: this.currentOffset,
            key,
            value,
            timestamp: Date.now(),
        };

        this.log.push(entry);
        this.hashIndex.set(key, this.currentOffset);
        this.currentOffset++;
    }

    get(key: string): string | null {
        const offset = this.hashIndex.get(key);

        if (offset === undefined) {
            return null;
        }

        const entry = this.log.find((e) => e.offset === offset);
        return entry ? entry.value : null;
    }

    delete(key: string): void {
        if (!this.hashIndex.has(key)) {
            return;
        }

        const entry: LogEntry = {
            offset: this.currentOffset,
            key,
            value: "[DELETED]",
            timestamp: Date.now(),
        };

        this.log.push(entry);
        this.hashIndex.delete(key);
        this.currentOffset++;
    }

    getLog(): LogEntry[] {
        return [...this.log];
    }

    getHashIndex(): HashIndexEntry[] {
        return Array.from(this.hashIndex.entries()).map(([key, offset]) => ({
            key,
            offset,
        }));
    }

    getStats() {
        return {
            logSize: this.log.length,
            indexSize: this.hashIndex.size,
            currentOffset: this.currentOffset,
        };
    }

    clear(): void {
        this.log = [];
        this.hashIndex.clear();
        this.currentOffset = 0;
    }

    compact(): number {
        const latestOffsets = new Set<number>();

        for (const entry of this.log) {
            if (entry.value !== "[DELETED]") {
                const offset = this.hashIndex.get(entry.key);
                if (offset !== undefined) {
                    latestOffsets.add(offset);
                }
            }
        }

        const oldLogSize = this.log.length;

        this.log = this.log.filter((entry) => latestOffsets.has(entry.offset));

        this.hashIndex.clear();
        this.currentOffset = 0;

        for (const entry of this.log) {
            entry.offset = this.currentOffset;
            this.hashIndex.set(entry.key, this.currentOffset);
            this.currentOffset++;
        }

        const removedCount = oldLogSize - this.log.length;
        return removedCount;
    }
}
