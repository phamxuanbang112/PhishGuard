/** Hai nhánh tín hiệu hội tụ tại biểu tượng PhishGuard. */
export function Circuit() {
  return (
    <div className="signal" aria-hidden="true">
      <svg viewBox="0 0 840 160" fill="none">
        {[0, 1].map((i) => (
          <g key={i} transform={i ? "translate(840 0) scale(-1 1)" : undefined}>
            {Array.from({ length: 9 }, (_, j) => (
              <path
                key={j}
                stroke="currentColor"
                strokeWidth={j === 4 ? 1.6 : 1}
                opacity={j === 4 ? 0.94 : 0.16 + Math.abs(j - 4) * 0.065}
                d={
                  "M0 " +
                  (108 - j * 7) +
                  " C105 " +
                  (112 - j * 13) +
                  " 139 " +
                  (10 + j * 13) +
                  " 219 " +
                  (59 + j * 5.25) +
                  " S300 " +
                  (115 - j * 9) +
                  " 366 " +
                  (74 + j * 1.5)
                }
              />
            ))}
            {[
              [96, 70, 3],
              [219, 80, 5],
              [316, 80, 3],
              [151, 48, 2],
              [260, 105, 2],
            ].map(([x, y, r]) => (
              <circle
                key={x}
                cx={x}
                cy={y}
                r={r}
                stroke="currentColor"
                strokeWidth="1.5"
                fill={r === 5 ? "var(--surface)" : "currentColor"}
              />
            ))}
          </g>
        ))}
        <g transform="translate(420 80)" stroke="currentColor">
          <circle r="71" strokeDasharray="1 7" opacity=".6" strokeWidth="3" />
          <circle r="59" fill="var(--surface)" strokeOpacity=".3" />
          <circle
            r="59"
            strokeWidth="2"
            strokeDasharray="23 162.35"
            strokeDashoffset="11.5"
          />
          <circle r="50" fill="var(--soft)" strokeOpacity=".15" />
        </g>
      </svg>
      <span />
    </div>
  );
}
