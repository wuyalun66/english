export default function LibrarySwitcher({
  activeLibraryId,
  collections,
  disabled,
  onSelect,
  progressMap,
}) {
  return (
    <aside className="card">
      <div className="card-inner stack">
        <div>
          <div className="eyebrow">词库管理</div>
          <h2 className="section-title">切换词库</h2>
          <p className="muted">
            每个词库都会保存自己的练习位置，重置当前词库时不会影响其他词库。
          </p>
        </div>

        {disabled ? <div className="muted">只有在单词模式下才能切换词库。</div> : null}

        <div className="practice-library-list">
          {collections.map((collection) => {
            const isActive = collection.id === activeLibraryId;
            const currentIndex = progressMap[collection.id] ?? 0;
            const currentLabel = collection.count ? `${currentIndex + 1} / ${collection.count}` : "0 / 0";

            return (
              <button
                key={collection.id}
                className={`library-card library-card-button${isActive ? " active" : ""}`}
                disabled={disabled}
                type="button"
                onClick={() => onSelect(collection.id)}
              >
                <div className="library-card-top">
                  <h3>{collection.label}</h3>
                  <span className="chip">{isActive ? "当前词库" : currentLabel}</span>
                </div>
                <p className="muted">{collection.description}</p>
                <strong>{collection.count} 个词条</strong>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
