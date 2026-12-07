import {state} from "../state";
import {t} from "../locale";
import {dateText} from "../../../modules/time/time";
import {statistics} from "./state";
import {Figure,FigurePair} from "./figures";
import {answerFigures,averageText} from "./presentation";
import type {AnswerStatistics} from "./answers";

function NumericSummary(props:{chart:()=>AnswerStatistics}) {
  return <FigurePair firstLabel={()=>t(state.locale.value,answerFigures(props.chart()).firstLabel)} first={()=>answerFigures(props.chart()).first}
    secondLabel={()=>t(state.locale.value,answerFigures(props.chart()).secondLabel)} second={()=>answerFigures(props.chart()).second}/>;
}
export function SpanSummary() {
  return <section className="statistics-section" when={statistics().habit!==undefined && statistics().habit!.span}>
      <h2>{t(state.locale.value,"stats_spans_title")}</h2>
      <NumericSummary chart={()=>statistics().charts[0]}/>
      <div className="statistics-spans-times">
        <FigurePair firstLabel={()=>t(state.locale.value,"stats_started")} first={()=>averageText(3,statistics().startAverage)}
          secondLabel={()=>t(state.locale.value,"stats_ended")} second={()=>averageText(3,statistics().endAverage)}/>
      </div>
  </section>;
}
export function AnswerSummary() {
  return <section className="statistics-section" when={statistics().habit!==undefined && statistics().charts.length>1}>
      <h2>{t(state.locale.value,"stats_answers_title")}</h2>
      {statistics().charts.map((chart,index)=><section className="statistics-answer" key={`chart-${chart.id}`} when={index>0 && chart.shown}>
        <h3>{chart.title}</h3>
        <div when={chart.type!==1}><NumericSummary chart={()=>chart}/></div>
        <div when={chart.type===1}>
          <Figure label={()=>t(state.locale.value,"stats_answered")} value={()=>String(chart.answered)}/>
          {chart.recent.map((row,index)=><div key={`recent-${index}`}><div className="statistics-recent"><p>{dateText(row.date)}</p><p>{row.text}</p></div><div className="statistics-rule"/></div>)}
        </div>
      </section>)}
  </section>;
}
