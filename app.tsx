import {App as HabitsView} from "./app-view";
import {startStandalone} from "./data/standalone";
import {restoreView} from "./host/view";

startStandalone();restoreView();
export function App() {return <HabitsView/>;}
export default <window title="Habits" w={1000} h={760} bg="#ffffff"><App/></window>;
