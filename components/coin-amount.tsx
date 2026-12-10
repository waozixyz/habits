import { Coin } from "ziran/icons/coin";

export function CoinAmount(props: {
  amount: () => number | string;
  className?: string;
  size?: number;
}) {
  return (
    <div className={"coin-amount" + (props.className ? " " + props.className : "")}>
      <Coin size={props.size ?? 16} className="coin-symbol" />
      <p>{props.amount()}</p>
    </div>
  );
}
