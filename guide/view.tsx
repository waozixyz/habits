import {Spotlight} from "../../../modules/ui/spotlight";
import {Icon} from "../../../modules/icons/icon";
import {filled} from "../../../modules/text/format";
import {state} from "../state";
import {t} from "../locale";
import {step,guideVisible,guideAnchor,nextGuide,previousGuide,dismissGuide} from "./state";

const textKeys=["guide_overview_progress","guide_coins","guide_overview_grid","guide_meditation_views",
  "guide_meditation_statistics","guide_meditation_edit","guide_meditation_session_data"];
export function Guide() {
  return <Spotlight id="habits-guide" open={guideVisible} anchor={guideAnchor} label={()=>t(state.locale.value,"guide_title")}
    text={()=>t(state.locale.value,textKeys[step.value])} progress={()=>filled(t(state.locale.value,"tutorial_step_progress"),step.value+1,7)}
    previousLabel={()=>t(state.locale.value,"back_button")} nextLabel={()=>t(state.locale.value,step.value===6?"practice_start_button":"next_button")}
    closeLabel={()=>t(state.locale.value,"close_button")} hasPrevious={()=>step.value>0}
    previousIcon={<Icon id={()=>21} size={20} label={()=>""} color={()=>"#0b0b0b"}/>}
    nextIcon={<Icon id={()=>step.value===6?0:95} size={20} label={()=>""} color={()=>"#ffffff"}/>}
    closeIcon={<Icon id={()=>123} size={24} label={()=>""} color={()=>"#0b0b0b"}/>}
    onPrevious={previousGuide} onNext={nextGuide} onClose={()=>{dismissGuide();}}/>;
}
