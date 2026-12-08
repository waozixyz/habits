import {signal} from "ziran";
import {setGuideSeen} from "../state";

export const step=signal(1);
export function resetGuide() {step.value=1;}
export function finishGuide() {if(setGuideSeen()) step.value=8;}
