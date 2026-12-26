// Picker order, one row per saved icon ID. Spaces inside a tag join words.
export const rewardIconTags = [
  "lotus|meditation|meditate|mindfulness",
  "zazen|zen|sitting meditation",
  "yoga|asana|pilates",
  "lungs|breath|breathing|breathe|breathwork",
  "flexibility|stretch|stretching",
  "fitness|gym|workout|exercise",
  "squats|squat|leg day",
  "lie down|lying down|rest",
  "jump|jumping|jump rope|skipping",
  "run|running|jog|jogging",
  "walk|walking|stroll",
  "hiking|hike|trail|trek",
  "bike|biking|cycling|bicycle",
  "swimming pool|pool|swim|swimming",
  "weightlifting|lifting|weights|lift weights",
  "barbell|dumbbell|dumbbells|strength training",
  "snowflake|snow|winter|skiing",
  "shower|showers|rinse",
  "drop|water|hydration",
  "teacup|tea|chai|matcha",
  "fork knife|fork|knife|meal|food|dinner|lunch|breakfast|brunch|restaurant|takeout",
  "sleep|sleeping|nap|naps|sleep in",
  "sun|sunshine|sunrise|sunbathing",
  "moon|moonlight|stargazing",
  "book|books|read|reading|novel|comics|manga",
  "quill pen|quill|poetry|calligraphy",
  "music|song|songs|album|playlist|concert",
  "brain|puzzle|puzzles|learning|study",
  "translate|translation|language|languages",
  "code|coding|programming",
  "leaf|nature|plant|plants|garden|gardening",
  "heart|love|romance|date night",
  "pray|prayer|praying|church",
  "broom|clean|cleaning|sweep",
  "wallet|cash|money|savings|coins",
  "target|goal|goals|darts|archery",
  "yinyang|yin yang|balance|harmony",
  "gift|gifts|present|surprise|reward",
  "film|films|movie|movies|cinema|netflix",
  "game|games|gaming|videogame|videogames|video game|video games|playstation|xbox|nintendo",
  "cake|cakes|cupcake|cupcakes|cheesecake|dessert",
  "pizza|pizzas|pizzeria",
  "shopping bag|shopping|shop|buy|purchase|bag",
  "airplane|plane|flight|fly|travel|trip|vacation",
  "ticket|tickets|show|theater|theatre",
  "headphone|headphones|earbuds|podcast|podcasts|audiobook",
  "push up|push ups|pushup|pushups",
  "cannabis|weed|marijuana",
  "cigarette|cigarettes|smoke|smoking",
  "beer|beers|lager|pint|ipa",
  "wineglass|wine glass|champagne|prosecco",
  "wine|wines|merlot|chardonnay",
  "bottle glass|bottle|liquor|whiskey|whisky",
  "drink|drinks|cocktail|cocktails|mocktail|juice|smoothie",
  "hamburger|hamburgers|burger|burgers|cheeseburger",
  "fries|french fries|chips",
  "ice cream|icecream|gelato|sorbet|sundae|froyo",
  "donut|donuts|doughnut|doughnuts",
  "candy|candies|sweet|sweets|swete|gummies|lollipop|treat|treats",
  "cookie|cookies|biscuit|biscuits",
  "tv|television|series|episode|episodes|streaming|youtube|anime",
  "cellphone|cell phone|phone|mobile|smartphone|screen time",
  "laptop|computer|pc|macbook",
  "sofa|couch|relax|relaxing|chill",
  "bath|bathtub|bubble bath|spa|soak",
  "celebrate|celebration|party|parties|confetti",
  "beachball|beach ball|beach|ball|volleyball",
  "diamond|diamonds|gem|jewelry|jewellery|ring",
  "t shirt|tshirt|shirt|shirts|clothes|clothing|outfit",
  "shoe|shoes|sneakers|boots",
  "lipstick|makeup|cosmetics|beauty",
  "car|drive|driving|road trip",
  "rose|roses|flower|flowers|bouquet",
  "mushroom|mushrooms|fungi",
  "campfire|camping|bonfire|camp",
  "soda|sodas|cola|coke|pepsi|pop|soft drink|soft drinks|lemonade",
  "diary|journal|journaling",
  "notebook|notepad|notes|stationery",
  "pen|pens|ink",
  "pencil|pencils|draw|drawing|sketch|art",
  "edit|editing|write|writing",
  "document|documents|paper|print",
  "keyboard|typing|keycaps",
  "bulb|light bulb|lightbulb|idea|ideas|lamp",
  "coffee|coffees|espresso|latte|cappuccino|mocha|cafe|starbucks",
  "bubble tea|boba|milk tea|bubbletea",
  "chocolate|chocolates|cocoa|choc|chocolate bar|hot chocolate|brownie|brownies",
  "candle|candles|scented candle|aromatherapy",
  "energy drink|energy drinks|red bull|redbull|monster|rockstar"
];

function taggedIcon(tag: string): number {
  const key = "|" + tag + "|";
  for (let i = 0; i < rewardIconTags.length; i++) {
    if (("|" + rewardIconTags[i] + "|").indexOf(key) >= 0) return i + 1;
  }
  return 0;
}

export function suggestRewardIcon(name: string): number {
  const text = name.toLowerCase();
  let previous = "", word = "", first = 0;
  for (let i = 0; i <= text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 97 && code <= 122) {
      word += text[i];
    } else if (word) {
      // A phrase like “energy drink” takes priority over a single word.
      const phrase = previous ? taggedIcon(previous + " " + word) : 0;
      if (phrase) return phrase;
      if (!first) first = taggedIcon(word);
      previous = word;
      word = "";
    }
  }
  return first || 38;
}
