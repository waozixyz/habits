import { Coin } from "../../../../modules/icons/coin";

export function CoinAmount(props: {
  amount: () => number | string;
  className?: string;
}) {
  return (
    <div className={"coin-amount" + (props.className ? " " + props.className : "")}>
      <Coin size={16} className="coin-symbol" />
      <p>{props.amount()}</p>
    </div>
  );
}
