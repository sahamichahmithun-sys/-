export type ExercisePoseId =
  | 'db_bench_press'
  | 'db_fly'
  | 'push_up'
  | 'pull_up'
  | 'single_arm_db_row'
  | 'db_pullover'
  | 'seated_cable_row'
  | 'barbell_rdl'
  | 'db_rdl'
  | 'goblet_squat'
  | 'bulgarian_split_squat'
  | 'step_up'
  | 'leg_press'
  | 'hip_thrust'
  | 'leg_extension'
  | 'lying_leg_curl'
  | 'standing_calf_raise'
  | 'seated_calf_raise'
  | 'overhead_press'
  | 'db_shoulder_press'
  | 'arnold_press'
  | 'rear_delt_fly'
  | 'face_pull'
  | 'db_curl'
  | 'hammer_curl'
  | 'tricep_pushdown'
  | 'overhead_tricep_ext'
  | 'hanging_leg_raise'
  | 'db_thruster'
  | 'farmer_walk'
  | 'barbell_squat_fallback'
  | 'bench_press_fallback'
  | 'barbell_row_fallback'
  | 'plank_fallback'
  | 'generic_dumbbell';

interface ExerciseIllustrationProps {
  pose: ExercisePoseId;
  accent: string;
  label?: string;
  compact?: boolean;
}

/**
 * Clean, studio-lit athletic form diagrams matched strictly to each exercise's
 * actual posture, equipment, target muscle highlight, and rep motion path.
 */
export function ExerciseIllustration({
  pose,
  accent,
  compact = false,
}: ExerciseIllustrationProps) {
  const body = '#1e293b';
  const equip = '#475569';
  const metal = '#94a3b8';
  const floor = '#cbd5e1';
  const strokeW = compact ? 5.2 : 4.6;

  return (
    <svg
      viewBox="0 0 160 120"
      className="h-full w-full"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={`bg-${pose}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f8fafc" />
          <stop offset="100%" stopColor="#e2e8f0" />
        </linearGradient>
        <radialGradient id={`spot-${pose}`} cx="50%" cy="45%" r="58%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.18" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <marker
          id={`arr-${pose}`}
          viewBox="0 0 8 8"
          refX="5"
          refY="4"
          markerWidth="4.5"
          markerHeight="4.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 7 4 L 0 7 z" fill={accent} />
        </marker>
      </defs>

      {/* Bright architectural studio backdrop matching our gym photos */}
      <rect width="160" height="120" fill={`url(#bg-${pose})`} />
      <rect width="160" height="120" fill={`url(#spot-${pose})`} />
      {/* Subtle studio floor horizon */}
      <rect x="0" y="99" width="160" height="21" fill="#e2e8f0" opacity="0.65" />
      <line x1="0" y1="99" x2="160" y2="99" stroke={floor} strokeWidth="1" />

      {/* 1. DUMBBELL BENCH PRESS */}
      {(pose === 'db_bench_press' || pose === 'bench_press_fallback') && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Flat Bench */}
          <rect x="34" y="76" width="76" height="8" rx="3" fill={equip} />
          <line x1="46" y1="84" x2="46" y2="100" stroke={equip} strokeWidth="4" />
          <line x1="98" y1="84" x2="98" y2="100" stroke={equip} strokeWidth="4" />
          {/* Athlete lying supine */}
          <circle cx="42" cy="69" r="7" fill={body} />
          <line x1="50" y1="71" x2="88" y2="71" stroke={body} strokeWidth="9" />
          {/* Highlighted Chest */}
          <ellipse cx="64" cy="68" rx="11" ry="4.5" fill={accent} opacity="0.85" />
          {/* Legs planted */}
          <path d="M 88 72 L 109 73 L 112 97" stroke={body} strokeWidth="5.5" />
          {/* Arms pressing dumbbells */}
          <path d="M 60 68 L 56 49 L 60 33" stroke={body} strokeWidth={strokeW} />
          <path d="M 70 68 L 76 49 L 74 33" stroke={body} strokeWidth={strokeW} />
          {/* Hex Dumbbells */}
          <g fill={equip}>
            <rect x="51" y="27" width="18" height="7" rx="2" fill={accent} />
            <rect x="65" y="27" width="18" height="7" rx="2" fill={accent} />
          </g>
          {/* Upward Press Arrow */}
          <line x1="67" y1="53" x2="67" y2="18" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 2. DUMBBELL CHEST FLY */}
      {pose === 'db_fly' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Bench (front-angled view) */}
          <rect x="62" y="72" width="36" height="10" rx="3" fill={equip} />
          <line x1="70" y1="82" x2="66" y2="100" stroke={equip} strokeWidth="4" />
          <line x1="90" y1="82" x2="94" y2="100" stroke={equip} strokeWidth="4" />
          {/* Torso + Head */}
          <circle cx="80" cy="54" r="7.5" fill={body} />
          <rect x="67" y="62" width="26" height="12" rx="5" fill={body} />
          <ellipse cx="80" cy="66" rx="10" ry="4" fill={accent} opacity="0.9" />
          {/* Wide Fly Arms */}
          <path d="M 68 65 Q 48 64 34 49" stroke={body} strokeWidth={strokeW} />
          <path d="M 92 65 Q 112 64 126 49" stroke={body} strokeWidth={strokeW} />
          {/* Dumbbells */}
          <rect x="26" y="42" width="13" height="8" rx="2" transform="rotate(-35 32 46)" fill={accent} />
          <rect x="121" y="42" width="13" height="8" rx="2" transform="rotate(35 127 46)" fill={accent} />
          {/* Arc Fly Arrows */}
          <path d="M 38 35 Q 56 22 72 28" stroke={accent} strokeWidth="2.2" strokeDasharray="3 2" markerEnd={`url(#arr-${pose})`} />
          <path d="M 122 35 Q 104 22 88 28" stroke={accent} strokeWidth="2.2" strokeDasharray="3 2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 3. PUSH-UP */}
      {pose === 'push_up' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Floor Mat */}
          <rect x="20" y="95" width="120" height="5" rx="2.5" fill={equip} opacity="0.6" />
          {/* Head & Straight Body Line */}
          <circle cx="118" cy="55" r="7.5" fill={body} />
          <line x1="109" y1="60" x2="36" y2="90" stroke={body} strokeWidth="8" />
          {/* Chest Highlight */}
          <ellipse cx="100" cy="67" rx="9" ry="4.5" transform="rotate(-22 100 67)" fill={accent} />
          {/* Arms pushing off floor */}
          <path d="M 103 64 L 97 80 L 106 94" stroke={body} strokeWidth={strokeW} />
          {/* Feet */}
          <line x1="36" y1="90" x2="32" y2="95" stroke={body} strokeWidth="5" />
          {/* Vertical Up/Down Motion Arrow */}
          <line x1="132" y1="78" x2="132" y2="48" stroke={accent} strokeWidth="2.2" markerStart={`url(#arr-${pose})`} markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 4. PULL-UP */}
      {pose === 'pull_up' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Overhead Pull-Up Rig */}
          <line x1="28" y1="20" x2="132" y2="20" stroke={equip} strokeWidth="5" />
          <line x1="36" y1="20" x2="36" y2="100" stroke={metal} strokeWidth="3.5" />
          <line x1="124" y1="20" x2="124" y2="100" stroke={metal} strokeWidth="3.5" />
          {/* Athlete Pulling Up */}
          <circle cx="80" cy="34" r="7.5" fill={body} />
          {/* Arms gripping bar */}
          <path d="M 67 48 L 54 34 L 58 20" stroke={body} strokeWidth={strokeW} />
          <path d="M 93 48 L 106 34 L 102 20" stroke={body} strokeWidth={strokeW} />
          {/* Back/Lat Torso */}
          <path d="M 68 46 L 92 46 L 87 72 L 73 72 Z" fill={body} />
          <path d="M 69 48 L 76 62 L 84 62 L 91 48 Z" fill={accent} opacity="0.9" />
          {/* Legs tucked slightly */}
          <path d="M 76 72 L 74 88 L 81 94" stroke={body} strokeWidth="5" />
          <path d="M 84 72 L 86 88 L 79 94" stroke={body} strokeWidth="5" />
          {/* Upward Arrow */}
          <line x1="112" y1="62" x2="112" y2="34" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 5. SINGLE-ARM DUMBBELL ROW */}
      {pose === 'single_arm_db_row' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Bench */}
          <rect x="44" y="68" width="66" height="8" rx="3" fill={equip} />
          <line x1="54" y1="76" x2="54" y2="100" stroke={equip} strokeWidth="4" />
          <line x1="100" y1="76" x2="100" y2="100" stroke={equip} strokeWidth="4" />
          {/* Athlete braced on bench */}
          <circle cx="110" cy="40" r="7" fill={body} />
          <line x1="102" y1="45" x2="62" y2="50" stroke={body} strokeWidth="9" />
          {/* Back / Lat highlight */}
          <ellipse cx="83" cy="46" rx="12" ry="4.5" fill={accent} />
          {/* Support hand + knee on bench */}
          <line x1="99" y1="47" x2="97" y2="68" stroke={metal} strokeWidth="4.5" />
          <path d="M 63 51 L 67 68 L 50 68" stroke={metal} strokeWidth="5" />
          {/* Planted outer leg */}
          <path d="M 62 51 L 46 76 L 44 98" stroke={body} strokeWidth="5.5" />
          {/* Rowing arm with dumbbell */}
          <path d="M 94 49 L 83 62 L 85 78" stroke={body} strokeWidth={strokeW} />
          <rect x="75" y="78" width="20" height="8" rx="2.5" fill={accent} />
          {/* Upward Row Arrow */}
          <line x1="72" y1="84" x2="72" y2="57" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 6. DUMBBELL PULLOVER */}
      {pose === 'db_pullover' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Bench */}
          <rect x="48" y="72" width="62" height="8" rx="3" fill={equip} />
          <line x1="60" y1="80" x2="60" y2="100" stroke={equip} strokeWidth="4" />
          <line x1="98" y1="80" x2="98" y2="100" stroke={equip} strokeWidth="4" />
          {/* Athlete lying on bench */}
          <circle cx="52" cy="64" r="7" fill={body} />
          <line x1="60" y1="67" x2="96" y2="67" stroke={body} strokeWidth="8.5" />
          <ellipse cx="75" cy="65" rx="11" ry="4.5" fill={accent} />
          <path d="M 96 68 L 116 70 L 118 98" stroke={body} strokeWidth="5.5" />
          {/* Arms arcing dumbbell behind head */}
          <path d="M 66 64 L 46 44 L 34 38" stroke={body} strokeWidth={strokeW} />
          <rect x="26" y="31" width="14" height="10" rx="2.5" transform="rotate(-35 33 36)" fill={accent} />
          {/* Pullover Arc Arrow */}
          <path d="M 38 25 Q 64 14 82 32" stroke={accent} strokeWidth="2.2" strokeDasharray="3 2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 7. SEATED CABLE ROW */}
      {pose === 'seated_cable_row' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Cable Tower Left */}
          <rect x="18" y="20" width="14" height="80" rx="2" fill={equip} />
          <rect x="34" y="72" width="12" height="24" rx="2" fill={metal} />
          {/* Seat Bench */}
          <rect x="74" y="78" width="44" height="7" rx="3" fill={equip} />
          <line x1="96" y1="85" x2="96" y2="100" stroke={equip} strokeWidth="4" />
          {/* Cable Wire */}
          <line x1="32" y1="60" x2="78" y2="60" stroke={accent} strokeWidth="2.2" />
          {/* Seated Athlete */}
          <circle cx="96" cy="36" r="7" fill={body} />
          <line x1="96" y1="45" x2="96" y2="75" stroke={body} strokeWidth="9" />
          <ellipse cx="99" cy="57" rx="5" ry="10" fill={accent} />
          {/* Extended legs to footplate */}
          <path d="M 93 75 L 66 77 L 46 82" stroke={body} strokeWidth="5.5" />
          {/* Arms pulling handle */}
          <path d="M 94 52 L 106 62 L 79 60" stroke={body} strokeWidth={strokeW} />
          <rect x="74" y="55" width="7" height="10" rx="2" fill={accent} />
          {/* Pull Back Arrow */}
          <line x1="56" y1="49" x2="82" y2="49" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 8. BARBELL / DUMBBELL ROMANIAN DEADLIFT */}
      {(pose === 'barbell_rdl' || pose === 'db_rdl' || pose === 'barbell_row_fallback') && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Athlete Hinged at Hips */}
          <circle cx="110" cy="42" r="7.5" fill={body} />
          <line x1="102" y1="47" x2="64" y2="56" stroke={body} strokeWidth="9" />
          {/* Legs with soft knee + Hamstring highlight */}
          <path d="M 64 58 L 72 78 L 69 98" stroke={body} strokeWidth="6" />
          <path d="M 61 61 L 67 76" stroke={accent} strokeWidth="5" />
          {/* Arms holding weight close to legs */}
          <line x1="94" y1="50" x2="91" y2="79" stroke={body} strokeWidth={strokeW} />
          {pose === 'db_rdl' ? (
            <rect x="81" y="78" width="20" height="8" rx="2.5" fill={accent} />
          ) : (
            <g>
              <line x1="78" y1="81" x2="104" y2="81" stroke={equip} strokeWidth="3.5" />
              <circle cx="91" cy="81" r="11" fill={accent} stroke={body} strokeWidth="2" />
            </g>
          )}
          {/* Hip Hinge Arrow */}
          <path d="M 55 46 L 40 46" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
          <path d="M 118 65 L 118 44" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 9. DUMBBELL GOBLET SQUAT */}
      {(pose === 'goblet_squat' || pose === 'barbell_squat_fallback') && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Upright Deep Squat Athlete */}
          <circle cx="80" cy="30" r="7.5" fill={body} />
          <line x1="80" y1="39" x2="74" y2="66" stroke={body} strokeWidth="9.5" />
          {/* Deep Squat Legs with Quad/Glute highlight */}
          <path d="M 74 66 L 98 69 L 94 98" stroke={body} strokeWidth="6" />
          <path d="M 76 66 L 94 68" stroke={accent} strokeWidth="5" />
          {/* Arms cradling Goblet Dumbbell at Chest */}
          <path d="M 80 44 L 91 53 L 96 46" stroke={body} strokeWidth={strokeW} />
          {/* Vertical Goblet Dumbbell */}
          <rect x="93" y="37" width="10" height="18" rx="2.5" fill={accent} />
          <rect x="91" y="36" width="14" height="5" rx="1.5" fill={equip} />
          <rect x="91" y="51" width="14" height="5" rx="1.5" fill={equip} />
          {/* Up/Down Squat Arrow */}
          <line x1="52" y1="74" x2="52" y2="42" stroke={accent} strokeWidth="2.2" markerStart={`url(#arr-${pose})`} markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 10. BULGARIAN SPLIT SQUAT */}
      {pose === 'bulgarian_split_squat' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Rear Bench */}
          <rect x="22" y="72" width="32" height="8" rx="3" fill={equip} />
          <line x1="28" y1="80" x2="28" y2="100" stroke={equip} strokeWidth="4" />
          <line x1="48" y1="80" x2="48" y2="100" stroke={equip} strokeWidth="4" />
          {/* Athlete */}
          <circle cx="88" cy="27" r="7.5" fill={body} />
          <line x1="87" y1="36" x2="82" y2="62" stroke={body} strokeWidth="9" />
          {/* Front Leg Bent 90° with Quad highlight */}
          <path d="M 83 62 L 108 66 L 106 98" stroke={body} strokeWidth="6" />
          <path d="M 86 63 L 105 66" stroke={accent} strokeWidth="5" />
          {/* Rear Leg Elevated on Bench */}
          <path d="M 80 63 L 64 81 L 46 72" stroke={metal} strokeWidth="5.5" />
          {/* Arms holding Dumbbells at sides */}
          <line x1="84" y1="42" x2="82" y2="69" stroke={body} strokeWidth={strokeW} />
          <rect x="73" y="68" width="18" height="7.5" rx="2.5" fill={accent} />
          {/* Vertical Drop Arrow */}
          <line x1="126" y1="46" x2="126" y2="76" stroke={accent} strokeWidth="2.2" markerStart={`url(#arr-${pose})`} markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 11. DUMBBELL STEP-UPS */}
      {pose === 'step_up' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Plyo Box */}
          <rect x="86" y="72" width="44" height="28" rx="3" fill={equip} />
          <line x1="88" y1="79" x2="128" y2="79" stroke={metal} strokeWidth="2" />
          {/* Athlete Stepping Up */}
          <circle cx="76" cy="24" r="7.5" fill={body} />
          <line x1="76" y1="33" x2="72" y2="59" stroke={body} strokeWidth="9" />
          {/* Lead Leg on Box */}
          <path d="M 74 58 L 96 54 L 100 72" stroke={body} strokeWidth="6" />
          <path d="M 77 57 L 94 54" stroke={accent} strokeWidth="5" />
          {/* Trailing Leg on Floor */}
          <path d="M 70 60 L 58 79 L 54 98" stroke={metal} strokeWidth="5.5" />
          {/* Dumbbells in hands */}
          <line x1="74" y1="39" x2="71" y2="66" stroke={body} strokeWidth={strokeW} />
          <rect x="62" y="65" width="18" height="7" rx="2.5" fill={accent} />
          {/* Step-Up Arrow */}
          <line x1="106" y1="48" x2="106" y2="24" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 12. LEG PRESS */}
      {pose === 'leg_press' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* 45° Sled Rails */}
          <line x1="48" y1="98" x2="124" y2="26" stroke={metal} strokeWidth="4" />
          <rect x="30" y="70" width="44" height="8" rx="3" transform="rotate(38 52 74)" fill={equip} />
          {/* Weighted Sled Plate */}
          <line x1="104" y1="26" x2="126" y2="48" stroke={equip} strokeWidth="7" />
          <circle cx="122" cy="31" r="10" fill={accent} stroke={body} strokeWidth="2" />
          {/* Reclined Athlete */}
          <circle cx="40" cy="52" r="7" fill={body} />
          <line x1="47" y1="58" x2="70" y2="78" stroke={body} strokeWidth="8.5" />
          {/* Legs Pressing Sled */}
          <path d="M 70 78 L 88 60 L 111 40" stroke={body} strokeWidth="6.5" />
          <path d="M 74 74 L 88 60" stroke={accent} strokeWidth="5" />
          {/* Diagonal Press Arrow */}
          <line x1="82" y1="36" x2="100" y2="20" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 13. BARBELL HIP THRUST */}
      {pose === 'hip_thrust' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Support Bench Left */}
          <rect x="20" y="68" width="38" height="32" rx="3" fill={equip} />
          {/* Athlete Bridge */}
          <circle cx="44" cy="52" r="7" fill={body} />
          <line x1="52" y1="60" x2="92" y2="60" stroke={body} strokeWidth="9" />
          {/* Glute Highlight */}
          <ellipse cx="88" cy="63" rx="10" ry="5.5" fill={accent} />
          {/* Vertical Shins */}
          <path d="M 92 60 L 114 62 L 116 98" stroke={body} strokeWidth="6" />
          {/* Barbell Across Hips */}
          <circle cx="92" cy="54" r="11" fill={accent} stroke={body} strokeWidth="2.2" />
          <circle cx="92" cy="54" r="3" fill="white" />
          {/* Upward Thrust Arrow */}
          <line x1="92" y1="88" x2="92" y2="69" stroke={accent} strokeWidth="2.4" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 14. SEATED LEG EXTENSION */}
      {pose === 'leg_extension' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Machine Frame & Seat */}
          <rect x="44" y="42" width="8" height="32" rx="3" fill={equip} />
          <rect x="48" y="68" width="36" height="8" rx="3" fill={equip} />
          <line x1="64" y1="76" x2="64" y2="100" stroke={equip} strokeWidth="4.5" />
          {/* Pivot & Lever Arm */}
          <circle cx="84" cy="74" r="4" fill={metal} />
          <line x1="84" y1="74" x2="112" y2="64" stroke={metal} strokeWidth="3.5" />
          <circle cx="114" cy="63" r="5" fill={accent} />
          {/* Seated Athlete */}
          <circle cx="58" cy="36" r="7" fill={body} />
          <line x1="58" y1="45" x2="60" y2="66" stroke={body} strokeWidth="8.5" />
          {/* Extending Leg with Quad highlight */}
          <path d="M 60 66 L 86 66 L 114 58" stroke={body} strokeWidth="6" />
          <line x1="65" y1="64" x2="84" y2="64" stroke={accent} strokeWidth="4.5" />
          {/* Extension Arc Arrow */}
          <path d="M 104 88 Q 124 78 122 52" stroke={accent} strokeWidth="2.2" strokeDasharray="3 2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 15. LYING LEG CURL */}
      {pose === 'lying_leg_curl' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Prone Curl Bench */}
          <rect x="34" y="72" width="76" height="8" rx="3" fill={equip} />
          <line x1="48" y1="80" x2="48" y2="100" stroke={equip} strokeWidth="4" />
          <line x1="96" y1="80" x2="96" y2="100" stroke={equip} strokeWidth="4" />
          {/* Athlete Lying Face Down */}
          <circle cx="42" cy="62" r="7" fill={body} />
          <line x1="50" y1="66" x2="88" y2="66" stroke={body} strokeWidth="8.5" />
          {/* Curling Legs with Hamstring highlight */}
          <path d="M 88 66 L 108 66 L 96 42" stroke={body} strokeWidth="6" />
          <line x1="91" y1="64" x2="106" y2="64" stroke={accent} strokeWidth="4.5" />
          {/* Roller Pad */}
          <circle cx="94" cy="42" r="5.5" fill={accent} />
          <line x1="108" y1="74" x2="94" y2="42" stroke={metal} strokeWidth="3" />
          {/* Curl Arc Arrow */}
          <path d="M 122 68 Q 124 44 104 34" stroke={accent} strokeWidth="2.2" strokeDasharray="3 2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 16. STANDING CALF RAISE */}
      {pose === 'standing_calf_raise' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Elevated Calf Block */}
          <rect x="60" y="90" width="38" height="10" rx="2" fill={equip} />
          {/* Standing Athlete Rising onto Toes */}
          <circle cx="80" cy="22" r="7" fill={body} />
          <line x1="80" y1="30" x2="80" y2="57" stroke={body} strokeWidth="9" />
          {/* Arms holding dumbbells or shoulder pads */}
          <line x1="72" y1="35" x2="66" y2="58" stroke={body} strokeWidth="4.5" />
          <line x1="88" y1="35" x2="94" y2="58" stroke={body} strokeWidth="4.5" />
          {/* Legs with Calf Muscle Highlight */}
          <line x1="76" y1="57" x2="76" y2="84" stroke={body} strokeWidth="5.5" />
          <line x1="84" y1="57" x2="84" y2="84" stroke={body} strokeWidth="5.5" />
          <ellipse cx="75" cy="75" rx="3.8" ry="7.5" fill={accent} />
          <ellipse cx="85" cy="75" rx="3.8" ry="7.5" fill={accent} />
          {/* Raised Heels on Block */}
          <path d="M 76 84 L 84 90" stroke={body} strokeWidth="4" />
          {/* Upward Heel Lift Arrow */}
          <line x1="108" y1="88" x2="108" y2="62" stroke={accent} strokeWidth="2.4" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 17. SEATED CALF RAISE */}
      {pose === 'seated_calf_raise' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Seat & Machine Base */}
          <rect x="40" y="68" width="32" height="8" rx="3" fill={equip} />
          <line x1="56" y1="76" x2="56" y2="100" stroke={equip} strokeWidth="4" />
          <rect x="86" y="91" width="24" height="9" rx="2" fill={equip} />
          {/* Weighted Knee Pad Lever */}
          <line x1="84" y1="56" x2="124" y2="66" stroke={metal} strokeWidth="4" />
          <rect x="78" y="52" width="16" height="8" rx="3" fill={accent} />
          <circle cx="118" cy="66" r="9" fill={equip} stroke={accent} strokeWidth="2" />
          {/* Seated Athlete */}
          <circle cx="56" cy="34" r="7" fill={body} />
          <line x1="56" y1="43" x2="56" y2="66" stroke={body} strokeWidth="8.5" />
          <path d="M 58 66 L 86 64 L 90 88 L 98 92" stroke={body} strokeWidth="6" />
          {/* Highlighted Lower Calf */}
          <ellipse cx="86" cy="78" rx="4" ry="7" fill={accent} />
          {/* Lift Arrow */}
          <line x1="104" y1="84" x2="104" y2="64" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 18. OVERHEAD BARBELL PRESS */}
      {pose === 'overhead_press' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Standing Athlete */}
          <circle cx="80" cy="40" r="7" fill={body} />
          <line x1="80" y1="49" x2="80" y2="74" stroke={body} strokeWidth="9" />
          <line x1="75" y1="74" x2="72" y2="98" stroke={body} strokeWidth="5.5" />
          <line x1="85" y1="74" x2="88" y2="98" stroke={body} strokeWidth="5.5" />
          {/* Deltoid Highlights */}
          <circle cx="71" cy="51" r="5" fill={accent} />
          <circle cx="89" cy="51" r="5" fill={accent} />
          {/* Arms Pressing Overhead */}
          <path d="M 71 51 L 63 36 L 64 21" stroke={body} strokeWidth={strokeW} />
          <path d="M 89 51 L 97 36 L 96 21" stroke={body} strokeWidth={strokeW} />
          {/* Loaded Barbell Overhead */}
          <line x1="34" y1="21" x2="126" y2="21" stroke={equip} strokeWidth="3.8" />
          <rect x="38" y="12" width="7" height="18" rx="2" fill={accent} />
          <rect x="115" y="12" width="7" height="18" rx="2" fill={accent} />
          {/* Upward Arrow */}
          <line x1="118" y1="54" x2="118" y2="33" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 19. SEATED DUMBBELL SHOULDER PRESS / ARNOLD PRESS */}
      {(pose === 'db_shoulder_press' || pose === 'arnold_press') && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* High-Back Bench */}
          <rect x="74" y="42" width="12" height="38" rx="3" fill={metal} opacity="0.6" />
          <rect x="60" y="76" width="40" height="7" rx="3" fill={equip} />
          <line x1="80" y1="83" x2="80" y2="100" stroke={equip} strokeWidth="4" />
          {/* Seated Athlete */}
          <circle cx="80" cy="40" r="7" fill={body} />
          <line x1="80" y1="49" x2="80" y2="75" stroke={body} strokeWidth="9" />
          <path d="M 74 75 L 65 82 L 66 98" stroke={body} strokeWidth="5" />
          <path d="M 86 75 L 95 82 L 94 98" stroke={body} strokeWidth="5" />
          {/* Deltoid Highlights */}
          <circle cx="71" cy="51" r="5" fill={accent} />
          <circle cx="89" cy="51" r="5" fill={accent} />
          {/* Arms Pressing Hex Dumbbells */}
          <path d="M 71 51 L 56 46 L 56 26" stroke={body} strokeWidth={strokeW} />
          <path d="M 89 51 L 104 46 L 104 26" stroke={body} strokeWidth={strokeW} />
          <rect x="46" y="20" width="20" height="8" rx="2.5" fill={accent} />
          <rect x="94" y="20" width="20" height="8" rx="2.5" fill={accent} />
          {pose === 'arnold_press' ? (
            <path d="M 44 38 Q 40 24 52 16" stroke={accent} strokeWidth="2" strokeDasharray="3 2" markerEnd={`url(#arr-${pose})`} />
          ) : (
            <line x1="124" y1="52" x2="124" y2="24" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
          )}
        </g>
      )}

      {/* 20. DUMBBELL REAR DELT FLY */}
      {pose === 'rear_delt_fly' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Hinged Athlete */}
          <circle cx="106" cy="36" r="7" fill={body} />
          <line x1="98" y1="42" x2="64" y2="54" stroke={body} strokeWidth="9" />
          {/* Rear Delt Highlight */}
          <circle cx="92" cy="43" r="6" fill={accent} />
          {/* Bent Knees */}
          <path d="M 64 55 L 72 76 L 68 98" stroke={body} strokeWidth="5.5" />
          {/* Arms Sweeping Out Wide */}
          <path d="M 92 44 L 84 62 L 62 66" stroke={metal} strokeWidth="4" strokeDasharray="3 2" />
          <path d="M 92 44 L 116 58 L 130 50" stroke={body} strokeWidth={strokeW} />
          <rect x="125" y="42" width="14" height="9" rx="2" transform="rotate(-25 132 46)" fill={accent} />
          {/* Sweep Up Arrow */}
          <path d="M 110 74 Q 126 70 132 56" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 21. FACE PULL */}
      {pose === 'face_pull' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* High Cable Tower Left */}
          <rect x="18" y="18" width="14" height="82" rx="2" fill={equip} />
          <circle cx="32" cy="36" r="4" fill={metal} />
          {/* Cable Rope to Face */}
          <line x1="32" y1="36" x2="86" y2="38" stroke={accent} strokeWidth="2.4" />
          <circle cx="86" cy="38" r="4.5" fill={accent} />
          {/* Standing Athlete Pulling to Forehead */}
          <circle cx="104" cy="34" r="7" fill={body} />
          <line x1="104" y1="43" x2="108" y2="72" stroke={body} strokeWidth="9" />
          <line x1="105" y1="72" x2="96" y2="98" stroke={body} strokeWidth="5.5" />
          <line x1="110" y1="72" x2="118" y2="98" stroke={body} strokeWidth="5.5" />
          {/* Rear Shoulder Highlight */}
          <circle cx="105" cy="46" r="5.5" fill={accent} />
          {/* High Elbows Pulling Rope */}
          <path d="M 104 46 L 116 37 L 88 38" stroke={body} strokeWidth={strokeW} />
          {/* Pull Arrow */}
          <line x1="54" y1="27" x2="82" y2="27" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 22. ALTERNATING DUMBBELL CURL & HAMMER CURL */}
      {(pose === 'db_curl' || pose === 'hammer_curl' || pose === 'generic_dumbbell') && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Standing Athlete */}
          <circle cx="80" cy="24" r="7.5" fill={body} />
          <line x1="80" y1="33" x2="80" y2="66" stroke={body} strokeWidth="9.5" />
          <line x1="75" y1="66" x2="72" y2="98" stroke={body} strokeWidth="5.5" />
          <line x1="85" y1="66" x2="88" y2="98" stroke={body} strokeWidth="5.5" />
          {/* Left Arm Resting with Dumbbell */}
          <line x1="71" y1="39" x2="64" y2="67" stroke={body} strokeWidth={strokeW} />
          <rect x="57" y="65" width="14" height="8" rx="2" fill={equip} />
          {/* Right Arm Curling Up with Bicep Highlight */}
          <path d="M 89 39 L 94 56 L 106 42" stroke={body} strokeWidth={strokeW} />
          <ellipse cx="93" cy="48" rx="5.5" ry="7" fill={accent} />
          {pose === 'hammer_curl' ? (
            /* Vertical Neutral Hammer Grip Dumbbell */
            <rect x="103" y="31" width="9" height="19" rx="2.5" fill={accent} />
          ) : (
            /* Supinated Horizontal Dumbbell */
            <rect x="98" y="37" width="19" height="8.5" rx="2.5" fill={accent} />
          )}
          {/* Curl Arc Arrow */}
          <path d="M 114 66 Q 124 54 118 39" stroke={accent} strokeWidth="2.2" strokeDasharray="3 2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 23. TRICEP ROPE PUSHDOWN */}
      {pose === 'tricep_pushdown' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* High Cable Tower Right */}
          <rect x="126" y="16" width="14" height="84" rx="2" fill={equip} />
          <line x1="104" y1="18" x2="126" y2="18" stroke={equip} strokeWidth="4" />
          {/* Vertical Cable & Rope */}
          <line x1="104" y1="18" x2="104" y2="66" stroke={accent} strokeWidth="2.4" />
          <path d="M 104 62 L 98 70 M 104 62 L 110 70" stroke={accent} strokeWidth="3.5" />
          {/* Standing Athlete */}
          <circle cx="72" cy="28" r="7" fill={body} />
          <line x1="72" y1="37" x2="72" y2="68" stroke={body} strokeWidth="9" />
          <line x1="68" y1="68" x2="64" y2="98" stroke={body} strokeWidth="5.5" />
          <line x1="76" y1="68" x2="82" y2="98" stroke={body} strokeWidth="5.5" />
          {/* Locked Elbow Extending Down + Tricep Highlight */}
          <ellipse cx="75" cy="49" rx="5" ry="7.5" fill={accent} />
          <path d="M 76 41 L 82 55 L 101 66" stroke={body} strokeWidth={strokeW} />
          {/* Downward Push Arrow */}
          <line x1="115" y1="44" x2="115" y2="74" stroke={accent} strokeWidth="2.4" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 24. OVERHEAD DUMBBELL TRICEP EXTENSION */}
      {pose === 'overhead_tricep_ext' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Athlete Standing */}
          <circle cx="80" cy="40" r="7" fill={body} />
          <line x1="80" y1="49" x2="80" y2="75" stroke={body} strokeWidth="9" />
          <line x1="75" y1="75" x2="72" y2="98" stroke={body} strokeWidth="5.5" />
          <line x1="85" y1="75" x2="88" y2="98" stroke={body} strokeWidth="5.5" />
          {/* Arms Extended Overhead Holding Dumbbell Behind Head */}
          <path d="M 74 50 L 72 28 L 80 18" stroke={body} strokeWidth={strokeW} />
          <path d="M 86 50 L 88 28 L 80 18" stroke={body} strokeWidth={strokeW} />
          {/* Tricep Highlight */}
          <ellipse cx="71" cy="39" rx="4.5" ry="7" fill={accent} />
          <ellipse cx="89" cy="39" rx="4.5" ry="7" fill={accent} />
          {/* Dumbbell Overhead */}
          <rect x="74" y="10" width="12" height="16" rx="2.5" fill={accent} />
          {/* Extension Arrow */}
          <line x1="108" y1="38" x2="108" y2="14" stroke={accent} strokeWidth="2.2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 25. HANGING LEG RAISE */}
      {pose === 'hanging_leg_raise' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* High Overhead Bar */}
          <line x1="28" y1="16" x2="132" y2="16" stroke={equip} strokeWidth="5" />
          <line x1="36" y1="16" x2="36" y2="100" stroke={metal} strokeWidth="3.5" />
          <line x1="124" y1="16" x2="124" y2="100" stroke={metal} strokeWidth="3.5" />
          {/* Hanging Athlete */}
          <line x1="68" y1="16" x2="68" y2="38" stroke={body} strokeWidth={strokeW} />
          <circle cx="68" cy="34" r="6.5" fill={body} />
          <line x1="68" y1="42" x2="68" y2="66" stroke={body} strokeWidth="9" />
          {/* Core Abs Highlight */}
          <rect x="65" y="49" width="7" height="14" rx="3" fill={accent} />
          {/* Legs Raised Straight Forward to 90° */}
          <line x1="69" y1="65" x2="112" y2="60" stroke={body} strokeWidth="6" />
          {/* Lift Arc Arrow */}
          <path d="M 84 90 Q 108 88 112 69" stroke={accent} strokeWidth="2.4" strokeDasharray="3 2" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 26. DUMBBELL THRUSTER */}
      {pose === 'db_thruster' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Dynamic Squat-to-Press Athlete */}
          <circle cx="80" cy="36" r="7" fill={body} />
          <line x1="80" y1="45" x2="80" y2="70" stroke={body} strokeWidth="9" />
          {/* Athletic Drive Stance with Quad + Shoulder Highlights */}
          <path d="M 75 70 L 66 84 L 70 98" stroke={body} strokeWidth="5.5" />
          <path d="M 85 70 L 94 84 L 90 98" stroke={body} strokeWidth="5.5" />
          <circle cx="71" cy="47" r="4.5" fill={accent} />
          <circle cx="89" cy="47" r="4.5" fill={accent} />
          <line x1="74" y1="73" x2="68" y2="83" stroke={accent} strokeWidth="4.5" />
          <line x1="86" y1="73" x2="92" y2="83" stroke={accent} strokeWidth="4.5" />
          {/* Arms Thruster Pressing Overhead */}
          <path d="M 71 47 L 60 36 L 60 20" stroke={body} strokeWidth={strokeW} />
          <path d="M 89 47 L 100 36 L 100 20" stroke={body} strokeWidth={strokeW} />
          <rect x="51" y="14" width="18" height="7.5" rx="2.5" fill={accent} />
          <rect x="91" y="14" width="18" height="7.5" rx="2.5" fill={accent} />
          {/* Explosive Vertical Arrow */}
          <line x1="122" y1="74" x2="122" y2="22" stroke={accent} strokeWidth="2.4" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* 27. DUMBBELL FARMER'S WALK */}
      {pose === 'farmer_walk' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          {/* Striding Upright Athlete */}
          <circle cx="80" cy="24" r="7.5" fill={body} />
          <line x1="80" y1="33" x2="80" y2="62" stroke={body} strokeWidth="9.5" />
          {/* Core & Trap Highlight */}
          <rect x="76" y="42" width="8" height="16" rx="3" fill={accent} />
          {/* Walking Stride Legs */}
          <path d="M 78 62 L 64 80 L 58 98" stroke={body} strokeWidth="5.8" />
          <path d="M 82 62 L 96 80 L 102 98" stroke={body} strokeWidth="5.8" />
          {/* Heavy Dumbbells Hanging at Sides */}
          <line x1="78" y1="38" x2="77" y2="69" stroke={body} strokeWidth={strokeW} />
          <rect x="65" y="68" width="24" height="9" rx="2.5" fill={accent} stroke={body} strokeWidth="1.5" />
          {/* Forward Walk Arrow */}
          <line x1="98" y1="42" x2="128" y2="42" stroke={accent} strokeWidth="2.4" markerEnd={`url(#arr-${pose})`} />
        </g>
      )}

      {/* Fallback Plank */}
      {pose === 'plank_fallback' && (
        <g strokeLinecap="round" strokeLinejoin="round" fill="none">
          <rect x="20" y="94" width="120" height="5" rx="2.5" fill={equip} opacity="0.6" />
          <circle cx="114" cy="64" r="7" fill={body} />
          <line x1="105" y1="68" x2="36" y2="88" stroke={body} strokeWidth="8.5" />
          <rect x="64" y="72" width="22" height="7" rx="3" transform="rotate(-16 75 75)" fill={accent} />
          <path d="M 102 70 L 100 92 L 114 92" stroke={body} strokeWidth={strokeW} />
        </g>
      )}
    </svg>
  );
}
