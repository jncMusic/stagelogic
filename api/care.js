// 클래스로직 고객 관리 API (/api/care/). 동작은 _care-core.js.
// 필요한 환경 변수: ME_PASSWORD, CLASSLOGIC_OPERATOR_KEY (클래스로직 OPERATOR_KEY 와 같은 값) · (선택) CLASSLOGIC_URL
import { createCareHandler } from './_care-core.js';

export default createCareHandler();
