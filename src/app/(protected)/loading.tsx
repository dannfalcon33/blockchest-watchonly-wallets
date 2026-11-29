import styles from "@/components/dashboard/DashboardComponents.module.css";

export default function ProtectedLoading() {
  return (
    <div className="page-stack" aria-busy="true" aria-label="Loading workspace">
      <div className={`skeleton ${styles.skeletonBar}`} />
      <div className={`skeleton ${styles.skeletonHero}`} />
      <div className="dashboard-grid grid-4">
        <div className={`skeleton ${styles.skeletonKpi}`} />
        <div className={`skeleton ${styles.skeletonKpi}`} />
        <div className={`skeleton ${styles.skeletonKpi}`} />
        <div className={`skeleton ${styles.skeletonKpi}`} />
      </div>
      <div className="dashboard-grid grid-2-1">
        <div className={`skeleton ${styles.skeletonChart}`} />
        <div className={`skeleton ${styles.skeletonChart}`} />
      </div>
    </div>
  );
}
