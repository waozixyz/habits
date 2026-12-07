import {state} from "../state";
import {t} from "../locale";
import {clockText} from "../../../modules/time/time";
import type {AnswerStatistics} from "./answers";

export function format(template:string,values:string[]): string {
  let text="",value=0;
  for (let i=0;i<template.length;i++) {
    if (template.charAt(i)==="%" && (template.charAt(i+1)==="s" || template.charAt(i+1)==="d") && value<values.length) {text+=values[value++];i++;}
    else text+=template.charAt(i);
  }
  return text;
}
export function dayCount(days:number): string {return format(t(state.locale.value,days===1 ? "stats_day_singular" : "stats_day_plural"),[String(days)]);}
export function spanText(minutes:number): string {return minutes>=60 ? String(Math.floor(minutes/60))+"h "+(minutes%60<10 ? "0" : "")+String(minutes%60)+"m" : String(minutes)+"m";}
export function valueText(type:number,value:number): string {return type===3 ? clockText(value%1440) : type===5 ? spanText(value) : String(value);}
export function averageText(type:number,average:number): string {
  if (average<0) return "-";
  if (type!==2) return valueText(type,Math.floor((average+50)/100));
  const tenths=Math.floor((average+5)/10);return String(Math.floor(tenths/10))+(tenths%10 ? "."+String(tenths%10) : "");
}
export function answerFigures(chart:AnswerStatistics): {firstLabel:string;first:string;secondLabel:string;second:string} {
  let firstLabel="stats_average",first="-",secondLabel=chart.type===5 ? "stats_longest" : "stats_total",second="-";
  if (chart.type===4) {firstLabel="answer_yes";first=String(chart.yes);secondLabel="answer_no";second=String(chart.no);}
  else if (chart.type===3) {
    first=averageText(3,chart.average);secondLabel="stats_time_range";
    if (chart.points.length) second=valueText(3,chart.lowest)+" - "+valueText(3,chart.highest);
  } else if (chart.points.length) {first=averageText(chart.type,chart.average);second=chart.type===5 ? spanText(chart.highest) : String(chart.sum);}
  if (chart.judged>0) {secondLabel="stats_on_target";second=String(chart.good)+"/"+String(chart.judged);}
  return {firstLabel,first,secondLabel,second};
}
