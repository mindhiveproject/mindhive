/**
 * Python helper appended to widget wrappers: re-serializes the JSON string a template returns,
 * turning NaN / Infinity (which `json.dumps` emits but the browser's JSON.parse rejects) into null.
 * Applied in the wrapper so components whose template code is already saved benefit too.
 */
export const JSON_SAFE_RESULT_PYTHON = `
def _mh_json_safe(returned):
    import json as _json
    import math as _math
    if not isinstance(returned, str):
        return returned
    try:
        obj = _json.loads(returned)
    except Exception:
        return returned
    def _clean(value):
        if isinstance(value, float):
            return value if _math.isfinite(value) else None
        if isinstance(value, dict):
            return {k: _clean(v) for k, v in value.items()}
        if isinstance(value, list):
            return [_clean(v) for v in value]
        return value
    return _json.dumps(_clean(obj))
`.trim();

const TEST_STATISTIC_KEYS = ["t_stat", "f_stat", "r", "p_value"];

/**
 * True when a successful test result carries a statistic that could not be computed
 * (NaN / Infinity in Python, null after JSON_SAFE_RESULT_PYTHON), e.g. when values don't vary.
 * @param {Record<string, unknown> | null | undefined} result
 */
export function hasUndefinedTestStatistic(result) {
  if (!result?.success) return false;
  return TEST_STATISTIC_KEYS.some(
    (key) =>
      Object.prototype.hasOwnProperty.call(result, key) &&
      !Number.isFinite(result[key]),
  );
}
