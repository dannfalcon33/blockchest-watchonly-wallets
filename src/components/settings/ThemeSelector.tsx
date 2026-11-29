"use client";

import { Check } from "lucide-react";
import { usePreferences } from "@/features/settings/PreferencesProvider";
import { THEME_PRESETS } from "@/features/settings/theme";
import styles from "@/components/dashboard/DashboardComponents.module.css";

export function ThemeSelector() {
  const { theme, setTheme, savingPreference } = usePreferences();

  return (
    <section className="panel" aria-label="Terminal theme presets">
      <div className="section-heading">
        <div>
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionSlash} aria-hidden="true" />
            <h2 className="section-title">Terminal Theme Presets</h2>
          </div>
          <p className={styles.sectionSubtitle}>
            Persisted in Neon PostgreSQL (<span className="mono">UserSettings</span>) and synced
            across desktop and mobile sessions.
          </p>
        </div>
        <span className="badge badge-cyan">{savingPreference ? "Saving..." : "Synced to Neon"}</span>
      </div>

      <div className={styles.themeGrid} role="radiogroup" aria-label="Select terminal theme">
        {THEME_PRESETS.map((preset) => {
          const isActive = theme === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              disabled={savingPreference}
              onClick={() => void setTheme(preset.id)}
              className={`${styles.themeCard} ${isActive ? styles.themeCardActive : ""}`}
            >
              <div className={styles.priceCardHeader}>
                <span className={`mono ${styles.themeCode}`}>THEME {preset.code}</span>
                {isActive ? (
                  <span className="badge badge-accent">
                    <Check size={12} aria-hidden="true" />
                    Active
                  </span>
                ) : null}
              </div>

              <div>
                <strong className={styles.themeName}>{preset.name}</strong>
                <span className={styles.themeDesc}>{preset.description}</span>
              </div>

              <div className={styles.swatchRow} aria-hidden="true">
                <span className={styles.swatch} style={{ background: preset.swatches.bg }} />
                <span className={styles.swatch} style={{ background: preset.swatches.surface }} />
                <span className={styles.swatch} style={{ background: preset.swatches.accent }} />
                <span className={styles.swatch} style={{ background: preset.swatches.secondary }} />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
