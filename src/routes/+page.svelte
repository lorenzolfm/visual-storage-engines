<script lang="ts">
    import {
        LogDatabase,
        type LogEntry,
        type HashIndexEntry,
    } from "$lib/LogDatabase";

    let db = new LogDatabase();
    let log: LogEntry[] = $state([]);
    let hashIndex: HashIndexEntry[] = $state([]);
    let stats = $state({ logSize: 0, indexSize: 0, currentOffset: 0 });

    let key = $state("");
    let value = $state("");
    let searchKey = $state("");
    let searchResult = $state<string | null>(null);
    let searchHighlight = $state<number | null>(null);
    let lastOperation = $state<string>("");

    let visualizationContainer: HTMLDivElement;

    function updateVisualization() {
        log = db.getLog();
        hashIndex = db.getHashIndex();
        stats = db.getStats();
    }

    async function handleSet() {
        if (!key.trim() || !value.trim()) return;

        db.set(key.trim(), value.trim());
        lastOperation = `SET "${key}" = "${value}"`;
        updateVisualization();
        key = "";
        value = "";
    }

    async function handleGet() {
        if (!searchKey.trim()) return;

        const result = db.get(searchKey.trim());
        searchResult = result;
        lastOperation = `GET "${searchKey}" → ${result !== null ? `"${result}"` : "NOT FOUND"}`;

        const indexEntry = hashIndex.find((e) => e.key === searchKey.trim());
        searchHighlight = indexEntry ? indexEntry.offset : null;

        updateVisualization();
    }

    async function handleDelete() {
        if (!searchKey.trim()) return;

        db.delete(searchKey.trim());
        lastOperation = `DELETE "${searchKey}"`;
        searchResult = null;
        searchHighlight = null;
        updateVisualization();
    }

    function handleCompact() {
        searchHighlight = null;
        const removed = db.compact();
        lastOperation = `COMPACTION: Removed ${removed} stale entries`;
        updateVisualization();
    }

    async function handleClear() {
        db.clear();
        lastOperation = "Database cleared";
        searchResult = null;
        searchHighlight = null;
        updateVisualization();
    }

    async function loadExample() {
        db.clear();
        db.set("user:1", "Alice");
        db.set("user:2", "Bob");
        db.set("user:3", "Charlie");
        db.set("user:1", "Alice Smith");
        db.set("product:1", "Laptop");
        db.set("user:2", "Bob Jones");
        lastOperation = "Loaded example data";
        updateVisualization();
    }

    updateVisualization();
</script>

<svelte:head>
    <title>Log-Structured Database Visualizer</title>
</svelte:head>

<div class="container">
    <header>
        <h1>🛢️ Interactive visualization of storage engines 🛢️</h1>
    </header>

    <div class="controls-section">
        <div class="card">
            <h2>💾 Write Operations</h2>
            <div class="input-group">
                <input
                    type="text"
                    bind:value={key}
                    placeholder="Key (e.g., user:1)"
                />
                <input
                    type="text"
                    bind:value
                    placeholder="Value (e.g., Alice)"
                />
                <button onclick={handleSet} class="btn-primary">Set Key</button>
            </div>
        </div>

        <div class="card">
            <h2>🔍 Read/Delete Operations</h2>
            <div class="input-group">
                <input
                    type="text"
                    bind:value={searchKey}
                    placeholder="Key to search or delete"
                />
                <button onclick={handleGet} class="btn-secondary"
                    >Get Value</button
                >
                <button onclick={handleDelete} class="btn-danger"
                    >Delete Key</button
                >
            </div>
            {#if searchResult !== null}
                <div class="result success">
                    ✓ Found: <strong>{searchResult}</strong>
                </div>
            {:else if searchResult === null && lastOperation.startsWith("GET")}
                <div class="result error">✗ Key not found</div>
            {/if}
        </div>

        <div class="card">
            <h2>🛠️ Database Operations</h2>
            <div class="button-group">
                <button onclick={handleCompact} class="btn-secondary"
                    >Compact Log</button
                >
                <button onclick={loadExample} class="btn-secondary"
                    >Load Example</button
                >
                <button onclick={handleClear} class="btn-danger"
                    >Clear All</button
                >
            </div>
        </div>
    </div>

    {#if lastOperation}
        <div class="last-operation">
            <strong>Last Operation:</strong>
            {lastOperation}
        </div>
    {/if}

    <div class="stats">
        <div class="stat-item">
            <span class="stat-label">Log Entries:</span>
            <span class="stat-value">{stats.logSize}</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Index Entries:</span>
            <span class="stat-value">{stats.indexSize}</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Current Offset:</span>
            <span class="stat-value">{stats.currentOffset}</span>
        </div>
    </div>

    {#if hashIndex.length > 0}
        <div class="info-banner">
            <span class="info-icon">ℹ️</span>
            <span
                >The hash index entries map to their corresponding entries in
                the log.</span
            >
        </div>
    {/if}

    <div class="visualization" bind:this={visualizationContainer}>
        <div class="vis-column">
            <h2>🗂️ Hash Index (In-Memory)</h2>
            <p class="description">
                Maps each key to the offset of its latest value in the log.
            </p>
            <div class="index-container">
                {#if hashIndex.length === 0}
                    <div class="empty-state">No active keys in index</div>
                {:else}
                    {#each hashIndex as entry}
                        <div
                            class="index-entry"
                            data-key={entry.key}
                            class:highlighted={searchHighlight === entry.offset}
                        >
                            <span class="index-key">{entry.key}</span>
                            <span class="index-offset"
                                >Offset {entry.offset}</span
                            >
                        </div>
                    {/each}
                {/if}
            </div>
        </div>

        <div class="vis-column">
            <h2>📝 Append-Only Log</h2>
            <p class="description">
                All writes are appended sequentially. Updates don't modify
                existing entries.
            </p>
            <div class="log-container">
                {#if log.length === 0}
                    <div class="empty-state">
                        No entries yet. Add some data!
                    </div>
                {:else}
                    {#each log as entry}
                        <div
                            class="log-entry"
                            data-offset={entry.offset}
                            class:highlighted={searchHighlight === entry.offset}
                            class:deleted={entry.value === "[DELETED]"}
                        >
                            <div class="entry-offset">
                                Offset {entry.offset}
                            </div>
                            <div class="entry-content">
                                <span class="entry-key">{entry.key}</span>
                                <span class="entry-separator">→</span>
                                <span class="entry-value">{entry.value}</span>
                            </div>
                            <div class="entry-time">
                                {new Date(entry.timestamp).toLocaleTimeString()}
                            </div>
                        </div>
                    {/each}
                {/if}
            </div>
        </div>
    </div>

    <div class="explanation">
        <h2>📖 How It Works</h2>
        <div class="explanation-grid">
            <div class="explanation-item">
                <h3>Writes (SET)</h3>
                <p>
                    New entries are always appended to the end of the log.
                    Updates don't modify existing entries—they add new ones. The
                    hash index is updated to point to the new offset.
                </p>
            </div>
            <div class="explanation-item">
                <h3>Reads (GET)</h3>
                <p>
                    First, look up the key in the hash index (O(1)). The index
                    returns an offset. Then, read the value from that offset in
                    the log. Very fast!
                </p>
            </div>
            <div class="explanation-item">
                <h3>Deletes</h3>
                <p>
                    Append a special "tombstone" marker to the log and remove
                    the key from the hash index. The old entry stays in the log
                    until compaction.
                </p>
            </div>
            <div class="explanation-item">
                <h3>Compaction</h3>
                <p>
                    Over time, the log grows with duplicate keys. Compaction
                    keeps only the latest value for each key, removing stale
                    entries and reclaiming space.
                </p>
            </div>
        </div>
    </div>
</div>

<style>
    :global(body) {
        margin: 0;
        padding: 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
            Oxygen, Ubuntu, Cantarell, sans-serif;
        background: #1d2021;
        min-height: 100vh;
    }

    .container {
        max-width: 1400px;
        margin: 0 auto;
        padding: 2rem;
    }

    header {
        text-align: center;
        color: #ebdbb2;
        margin-bottom: 2rem;
    }

    h1 {
        font-size: 2.5rem;
        margin: 0 0 0.5rem 0;
        text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.4);
    }

    .controls-section {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 1rem;
        margin-bottom: 1rem;
    }

    .card {
        background: #282828;
        border-radius: 12px;
        padding: 1.5rem;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
        border: 1px solid #3c3836;
    }

    .card h2 {
        margin: 0 0 1rem 0;
        font-size: 1.2rem;
        color: #ebdbb2;
    }

    .input-group {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
    }

    .button-group {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
    }

    input {
        flex: 1;
        min-width: 150px;
        padding: 0.6rem;
        border: 2px solid #504945;
        border-radius: 6px;
        font-size: 0.95rem;
        transition: border-color 0.2s;
        background: #3c3836;
        color: #ebdbb2;
    }

    input:focus {
        outline: none;
        border-color: #d79921;
    }

    button {
        padding: 0.6rem 1.2rem;
        border: none;
        border-radius: 6px;
        font-size: 0.95rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s;
    }

    .btn-primary {
        background: #458588;
        color: #ebdbb2;
    }

    .btn-primary:hover {
        background: #83a598;
        transform: translateY(-1px);
    }

    .btn-secondary {
        background: #98971a;
        color: #ebdbb2;
    }

    .btn-secondary:hover {
        background: #b8bb26;
        transform: translateY(-1px);
    }

    .btn-danger {
        background: #cc241d;
        color: #ebdbb2;
    }

    .btn-danger:hover {
        background: #fb4934;
        transform: translateY(-1px);
    }

    .result {
        margin-top: 1rem;
        padding: 0.75rem;
        border-radius: 6px;
        font-size: 0.95rem;
    }

    .result.success {
        background: #3c3836;
        color: #b8bb26;
        border: 2px solid #98971a;
    }

    .result.error {
        background: #3c3836;
        color: #fb4934;
        border: 2px solid #cc241d;
    }

    .last-operation {
        background: #282828;
        padding: 1rem;
        border-radius: 8px;
        margin-bottom: 1rem;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
        font-size: 0.95rem;
        color: #ebdbb2;
        border: 1px solid #3c3836;
    }

    .stats {
        display: flex;
        gap: 1rem;
        margin-bottom: 1rem;
        flex-wrap: wrap;
    }

    .info-banner {
        background: #458588;
        color: #ebdbb2;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        margin-bottom: 1.5rem;
        display: flex;
        align-items: center;
        gap: 0.75rem;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
        animation: slideIn 0.5s ease-out;
        border: 1px solid #83a598;
    }

    @keyframes slideIn {
        from {
            opacity: 0;
            transform: translateY(-10px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .info-icon {
        font-size: 1.5rem;
        animation: bounce 2s ease-in-out infinite;
    }

    @keyframes bounce {
        0%,
        100% {
            transform: translateY(0);
        }
        50% {
            transform: translateY(-3px);
        }
    }

    .info-banner span:not(.info-icon) {
        font-size: 0.95rem;
        line-height: 1.5;
    }

    .stat-item {
        background: #282828;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
        display: flex;
        align-items: center;
        gap: 0.5rem;
        border: 1px solid #3c3836;
    }

    .stat-label {
        font-weight: 600;
        color: #a89984;
    }

    .stat-value {
        font-size: 1.5rem;
        font-weight: bold;
        color: #d79921;
    }

    .visualization {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1.5rem;
        margin-bottom: 2rem;
        position: relative;
    }

    @media (max-width: 900px) {
        .visualization {
            grid-template-columns: 1fr;
        }
    }

    .vis-column {
        background: #282828;
        border-radius: 12px;
        padding: 1.5rem;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
        position: relative;
        z-index: 1;
        border: 1px solid #3c3836;
    }

    .vis-column h2 {
        margin: 0 0 0.5rem 0;
        font-size: 1.3rem;
        color: #ebdbb2;
    }

    .description {
        margin: 0 0 1rem 0;
        color: #a89984;
        font-size: 0.9rem;
        line-height: 1.5;
    }

    .log-container,
    .index-container {
        max-height: 500px;
        overflow-y: auto;
        border: 2px solid #504945;
        border-radius: 8px;
        padding: 0.5rem;
        background: #1d2021;
    }

    .empty-state {
        padding: 2rem;
        text-align: center;
        color: #665c54;
        font-style: italic;
    }

    .log-entry {
        background: #32302f;
        border: 2px solid #504945;
        border-radius: 8px;
        padding: 0.75rem;
        margin-bottom: 0.5rem;
        transition: all 0.3s;
        position: relative;
    }

    .log-entry.highlighted {
        background: #3c3836;
        border-color: #d79921;
        box-shadow: 0 0 0 3px rgba(215, 153, 33, 0.3);
        animation: pulse 1.5s ease-in-out infinite;
    }

    @keyframes pulse {
        0%,
        100% {
            box-shadow: 0 0 0 3px rgba(215, 153, 33, 0.3);
        }
        50% {
            box-shadow: 0 0 0 6px rgba(215, 153, 33, 0.4);
        }
    }

    .log-entry.deleted {
        background: #3c1f1e;
        border-color: #cc241d;
        opacity: 0.6;
    }

    .entry-offset {
        font-size: 0.75rem;
        color: #83a598;
        font-weight: 600;
        margin-bottom: 0.25rem;
    }

    .entry-content {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin-bottom: 0.25rem;
    }

    .entry-key {
        font-weight: 600;
        color: #fabd2f;
        font-family: "Courier New", monospace;
    }

    .entry-separator {
        color: #a89984;
    }

    .entry-value {
        color: #b8bb26;
        font-family: "Courier New", monospace;
    }

    .entry-time {
        font-size: 0.7rem;
        color: #928374;
    }

    .index-entry {
        background: #32302f;
        border: 2px solid #504945;
        border-radius: 8px;
        padding: 0.75rem;
        margin-bottom: 0.5rem;
        display: flex;
        align-items: center;
        gap: 0.75rem;
        transition: all 0.3s;
        position: relative;
    }

    .index-entry.highlighted {
        background: #3c3836;
        border-color: #d79921;
        box-shadow: 0 0 0 3px rgba(215, 153, 33, 0.3);
        animation: pulse 1.5s ease-in-out infinite;
    }

    .index-key {
        font-weight: 600;
        color: #fabd2f;
        font-family: "Courier New", monospace;
        flex: 1;
    }

    .index-offset {
        color: #83a598;
        font-weight: 600;
        font-size: 0.9rem;
    }

    .explanation {
        background: #282828;
        border-radius: 12px;
        padding: 2rem;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
        border: 1px solid #3c3836;
    }

    .explanation h2 {
        margin: 0 0 1.5rem 0;
        font-size: 1.5rem;
        color: #ebdbb2;
    }

    .explanation-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
        gap: 1.5rem;
    }

    .explanation-item h3 {
        color: #d79921;
        margin: 0 0 0.5rem 0;
        font-size: 1.1rem;
    }

    .explanation-item p {
        margin: 0;
        color: #a89984;
        line-height: 1.6;
        font-size: 0.95rem;
    }
</style>
