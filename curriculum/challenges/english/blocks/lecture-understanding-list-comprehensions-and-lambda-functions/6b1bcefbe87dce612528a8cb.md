---
id: 6b1bcefbe87dce612528a8cb
title: What Are List Comprehensions and What Are Some Useful Functions to Work with Lists?
challengeType: 19
dashedName: what-are-list-comprehensions-and-what-are-some-useful-functions-to-work-with-lists
---

# --description--

For the past few lessons, you have been getting comfortable working with loops like this:

```py
even_numbers = []

for num in range(21):
    if num % 2 == 0:
        even_numbers.append(num)

print(even_numbers)
```

This example creates a new empty list called `even_numbers` and loops through a sequence of numbers between `0` and `20`. Inside the loop, there's a condition that checks if the current number has a remainder of `0` when divided by `2`. This is used to determine if the number is even. If the condition is `True`, then the current `num` is appended at the end of the `even_numbers` list. Finally, we print the `even_numbers` list to the console.

## What Is List Comprehension?

While this code works, there is a more concise way to write this that uses list comprehension instead. List comprehension allows you to create a new list in a single line by writing a loop directly within square brackets. This makes the code shorter and often easier to read.

The basic syntax of a list comprehension looks like this:

```py
[expression for item in iterable]
```

For each item in the iterable, the expression before `for` is evaluated, and the result is added to the new list. Here is an example that creates a list with each number from `0` to `4` multiplied by `2`:

```py
doubled = [num * 2 for num in range(5)]
print(doubled) # [0, 2, 4, 6, 8]
```

## Filtering with a Trailing `if`

Optionally, you can add an `if` condition at the end of a list comprehension. Only the items for which the condition is truthy are added to the new list, while the other items are skipped.

Here is the even numbers example from earlier refactored using list comprehension:

```py
even_numbers = [num for num in range(21) if num % 2 == 0]
print(even_numbers)
```

In this refactored example, the `even_numbers` list is created using a single line of code. The list comprehension loops through numbers from `0` to `20`, and includes only those that are divisible by `2`. This approach is more compact and eliminates the need for a separate loop and conditional block.

## Creating Separate Inner Lists

Earlier, you learned that `[[]] * 3` repeats references to one inner list. A comprehension can create a separate inner list on each iteration instead:

```py
rows = [[] for _ in range(3)]
print(rows[0] is rows[1]) # False

rows[0].append('hello')
print(rows) # [['hello'], [], []]
```

The expression `[]` is evaluated on each iteration, so each position refers to a different list. The loop variable is not used in the expression; the range only controls how many lists are created.

When a loop variable is not needed, Python developers conventionally name it `_` to signal that its value is intentionally ignored. `_` is still an ordinary variable name.

## Using Conditional Expressions in List Comprehensions

So far, you have used `if` and `else` to write conditional statements. Python also has a conditional expression, which is written in a single line and produces a value. Here is its syntax:

```py
value_if_true if condition else value_if_false
```

If the condition is truthy, the whole expression evaluates to the value before `if`. Otherwise, it evaluates to the value after `else`. Here is an example:

```py
num = 7
label = 'Even' if num % 2 == 0 else 'Odd'
print(label) # Odd
```

Since `7` is not evenly divisible by `2`, the condition is `False`, and `'Odd'` is assigned to `label`.

You can use a conditional expression as the expression before `for` in a list comprehension. In that case, it chooses a value for every item in the iterable, so the new list has the same number of items as the original. This is different from a trailing `if`, which can exclude items from the new list.

Let's take a look at an example:

```py
numbers = [1, 2, 3, 4, 5]
result = [(num, 'Even') if num % 2 == 0 else (num, 'Odd') for num in numbers]
print(result)
```

In this example, we have a list of numbers and want to create a new list of tuples indicating which numbers are even or odd. In the first part of the list comprehension, we use an `if`/`else` conditional expression to check if the number is evenly divisible by `2`. If so, then the result is a tuple of that number followed by the word `Even`. Otherwise, the result is a tuple with the number followed by the word `Odd`.

Here is what the result looks like printed in the console:

```py
[(1, 'Odd'), (2, 'Even'), (3, 'Odd'), (4, 'Even'), (5, 'Odd')]
```

## Filtering Lists with `filter()`

Another way to create a list starting from an existing iterable is the `filter()` function. Here is an example of creating a new list of just words longer than four characters:

```py
words = ['tree', 'sky', 'mountain', 'river', 'cloud', 'sun']

def is_long_word(word):
    return len(word) > 4

long_words = list(filter(is_long_word, words))
print(long_words) # ['mountain', 'river', 'cloud']
```

The `filter()` function is used to select elements from an iterable that meet a specific condition. The `filter()` function accepts a function and an iterable for its arguments. In this example, we are passing in an `is_long_word` function into the `filter()` function to check if the number of characters in the current word is greater than `4`. `is_long_word` is written without parentheses because you are passing the function itself, not calling it. The `filter()` function calls `is_long_word` on each word for you. Like `zip()`, the `filter()` function returns an iterator, which gives only the words that meet the condition. The `list()` function collects those words into a new list, which is assigned to the `long_words` variable.

## Transforming Lists with `map()`

Aside from the `filter()` function, there are a few more functions that are helpful when working with lists. Another function to be aware of is the `map()` function, which takes an iterable and applies a function to each of its elements. Here is an example of using the `map()` function to convert a list of temperatures from Celsius to Fahrenheit:

```py
celsius = [0, 10, 20, 30, 40]

def to_fahrenheit(temp):
    return (temp * 9/5) + 32

fahrenheit = list(map(to_fahrenheit, celsius))
print(fahrenheit) # [32.0, 50.0, 68.0, 86.0, 104.0]
```

Just like the `filter()` function, `map()` accepts a function and an iterable for its arguments. The `to_fahrenheit` function takes a temperature and converts it from Celsius to Fahrenheit. Again, `to_fahrenheit` is passed without parentheses, and `map()` calls it on each temperature in the `celsius` list. The `map()` function also returns an iterator, this time of the converted values, so `list()` is used again to collect them into a list.

## Adding Up Values with `sum()`

The last function we will look at is the `sum()` function. This function is used to get the sum from an iterable like a list or tuple. Here is an example of using the `sum()` function:

```py
numbers = [5, 10, 15, 20]
total = sum(numbers)
print(total) # Result: 50
```

You can also pass in an optional `start` argument which sets the initial value for the summation. Here is an updated example using the `start` argument as a positional argument:

```py
numbers = [5, 10, 15, 20]
total = sum(numbers, 10) # positional argument
print(total) # 60
```

You can also choose to use the `start` argument as a keyword argument like this instead:

```py
numbers = [5, 10, 15, 20]
total = sum(numbers, start=10) # keyword argument
print(total) # 60
```

Both versions will produce the same result, but the keyword argument is a little more explicit.

List comprehension as well as other functions like `map()`, `filter()`, and `sum()` might seem a little confusing at first. But with enough practice and time, you will start to feel more comfortable using them in your Python programs.

# --questions--

## --text--

Which of the following is the correct way to use list comprehension?

## --answers--

```py
[while for loop num in range(21)]
```

### --feedback--

Review the beginning of the lesson for the answer.

---

```py
[num for num in range(21) if num % 2 == 0]
```

---

```py
[num for num]
```

### --feedback--

Review the beginning of the lesson for the answer.

---

```py
[for num in range(21) if num % 2 == 0]
```

### --feedback--

Review the beginning of the lesson for the answer.

## --video-solution--

2

## --text--

Which of the following functions takes an iterable and applies a function to each of its elements?

## --answers--

`memoryview`

### --feedback--

Think of the function that "maps" a transformation onto every item in a list, one by one.

---

`map`

---

`max`

### --feedback--

Think of the function that "maps" a transformation onto every item in a list, one by one.

---

`min`

### --feedback--

Think of the function that "maps" a transformation onto every item in a list, one by one.

## --video-solution--

2

## --text--

What will be printed to the console?

```py
numbers = [5, 10, 15, 20]
total = sum(numbers, start=10)
print(total) # ?
```

## --answers--

`60`

---

`50`

### --feedback--

Review the end of the lesson for the answer.

---

`40`

### --feedback--

Review the end of the lesson for the answer.

---

`70`

### --feedback--

Review the end of the lesson for the answer.

## --video-solution--

1
