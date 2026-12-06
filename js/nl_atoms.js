export const atomsToNaturalLanguage = {
    "mud_a": ["agent a is muddy", "a is muddy"],
    "mud_b": ["agent b is muddy", "b is muddy"],
    "not mud_a": ["agent a is not muddy", "a is not muddy"],
    "not mud_b": ["agent b is not muddy", "b is not muddy"],
    "p": ["p"],
    "q": ["q"],
    "marble_in_basket": ["the marble is in the basket", "marble is in the basket", "marble is in basket", "marble in basket"],
    "not marble_in_basket": ["the marble is not in the basket", "marble is not in the basket", "marble is not in basket", "marble not in basket"],    
}

for (const color of ["red", "white"])
    for (const a of ["a", "b", "agent a", "agent b"])
        atomsToNaturalLanguage[`${color}_hat_${a[a.length-1]}`] =
            [`${a}'s hat is ${color}`,
            `hat of ${a} is ${color}`,
            `the hat of ${a} is ${color}`,
            `${a} has a ${color} hat`];

for (const atom in atomsToNaturalLanguage)
    atomsToNaturalLanguage[atom].push(atom);