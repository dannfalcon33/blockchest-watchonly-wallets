export default function ProtectedLoading() {
  return (
    <div className="page-stack" aria-busy="true" aria-label="Loading workspace">
      <div className="skeleton" style={{ height: 48, width: "100%" }} />
      <div className="skeleton" style={{ height: 190, width: "100%" }} />
      <div className="dashboard-grid grid-4">
        <div className="skeleton" style={{ height: 132 }} />
        <div className="skeleton" style={{ height: 132 }} />
        <div className="skeleton" style={{ height: 132 }} />
        <div className="skeleton" style={{ height: 132 }} />
      </div>
      <div className="dashboard-grid grid-2-1">
        <div className="skeleton" style={{ height: 320 }} />
        <div className="skeleton" style={{ height: 320 }} />
      </div>
    </div>
  );
}
