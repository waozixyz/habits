import {viewport} from "ziran/ui";

export function editorWidth(): number {return Math.max(48,Math.min(440,viewport().width-64));}
