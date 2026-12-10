---
id: 67f39babe1e2ec1fb6eea32a
title: Dictionaries and Sets Review
challengeType: 31
dashedName: review-dictionaries-and-sets
---

# --description--

## Dictionaries

- **Dictionaries**: Dictionaries are built-in data structures that store collections of key-value pairs. Keys must be unique. Numbers, strings, and tuples of numbers and strings can be used as keys, but a tuple that contains a list can't. Values can be repeated and can be any data type. Dictionaries also keep the order in which items were added. This is the general syntax of a Python dictionary:

```python
dictionary = {
    key1: value1,
    key2: value2
}
```

- **`dict()` Constructor**: The `dict()` constructor is an alternative way to build the dictionary. You pass a list of tuples as an argument to the `dict()` constructor. These tuples contain the key as the first element and the value as the second element.

```python
pizza = dict([('name', 'Margherita Pizza'), ('price', 8.9), ('calories_per_slice', 250), ('toppings', ['mozzarella', 'basil'])])
```

- **Bracket Notation**: To access the value of a key-value pair, you can use the syntax known as bracket notation. Accessing a key that does not exist raises a `KeyError`.

```python
dictionary[key]
```

- **Bracket Assignment**: You can add a new key-value pair or update the value of an existing key with bracket notation. If the key doesn't exist, it's added. If it already exists, its value is replaced.

```python
dictionary[key] = value
```

- **Nested Dictionaries**: A dictionary can contain other dictionaries as values. Use successive pairs of square brackets to access a value in a nested dictionary.

```python
contacts = {'Maria': {'phone': '555-0101', 'email': 'maria@example.com'}}

print(contacts['Maria']['email'])  # maria@example.com
```

- **Checking for Keys**: The `in` and `not in` operators check whether a key is present in a dictionary.

```python
contact = {'phone': '555-0101'}

print('phone' in contact)      # True
print('email' not in contact)  # True
```

- **Updating Values While Looping**: You can update the values of existing keys inside a loop over `items()` by assigning to each key.

```python
products = {'apple': 10, 'pear': 20}

for product, price in products.items():
    products[product] = round(price * 0.8)

print(products)  # {'apple': 8, 'pear': 16}
```

## Common Dictionary Methods

- **`get()` Method**: The `get()` method retrieves the value associated with a key. It's similar to the bracket notation, but it returns `None` if the key doesn't exist. You can pass a second argument to return a different default value instead.

```python
dictionary.get(key, default)
```

- **`keys()` and `values()` Methods**: The `keys()` and `values()` methods return a view object with all the keys and values in the dictionary, respectively. A view object is a way to see the content of a dictionary without creating a separate copy of the data.

```python
pizza = {
    'name': 'Margherita Pizza',
    'price': 8.9,
    'calories_per_slice': 250
}

pizza.keys()
# dict_keys(['name', 'price', 'calories_per_slice'])

pizza.values()
# dict_values(['Margherita Pizza', 8.9, 250])
```

- **`items()` Method**: The `items()` method returns a view object with all the key-value pairs in the dictionary, including both the keys and the values.

```python
pizza.items()
# dict_items([('name', 'Margherita Pizza'), ('price', 8.9), ('calories_per_slice', 250)])
```

- **`clear()` Method**: The `clear()` method removes all the key-value pairs from the dictionary.

```python
pizza.clear()
```

- **`pop()` Method**: The `pop()` method removes the key-value pair with the key specified as the first argument and returns its value. If the key doesn't exist, it returns the default value specified as the second argument. If the key doesn't exist and the default value is not specified, a `KeyError` is raised.

```python
pizza.pop('price', 10)
pizza.pop('total_price') # KeyError
```

- **`popitem()` Method**: In Python 3.7 and above, the `popitem()` method removes the last inserted item.

```python
pizza.popitem()
```

- **`update()` Method**: The `update()` method updates the key-value pairs with the key-value pairs of another dictionary. If they have keys in common, their values are overwritten. New keys will be added to the dictionary as new key-value pairs.

```python
pizza.update({ 'price': 15, 'total_time': 25 })
```

- **Copying Dictionaries**: Both `dictionary.copy()` and `dict(dictionary)` create a shallow copy: a new outer dictionary whose keys and values refer to the same objects as those in the original. Replacing an entry affects only that dictionary, but mutating a shared nested value is visible through both.

```python
settings = {'theme': 'light', 'languages': ['English']}
copied_settings = settings.copy()
copied_settings['theme'] = 'dark'
copied_settings['languages'].append('Spanish')

print(settings['theme'])      # light
print(settings['languages'])  # ['English', 'Spanish']
```

- **Renaming a Key**: Remove the old key with `pop()` and assign its value to the new key. Check that the old key exists and the new key is unused to avoid losing an existing value.

```python
contacts = {'David': {'phone': '555-0104'}}

if 'David' in contacts and 'Dave' not in contacts:
    contacts['Dave'] = contacts.pop('David')

print(contacts)  # {'Dave': {'phone': '555-0104'}}
```

## Looping Over a Dictionary

- **Iterating Over Values**: If you need to iterate over the values in a dictionary, you can write a `for` loop with `values()` to get all the values of a dictionary.

```python
products = {
    'Laptop': 990,
    'Smartphone': 600,
    'Tablet': 250,
    'Headphones': 70,
}

for price in products.values():
    print(price)
```

Output:

```md
990
600
250
70
```

- **Iterating Over Keys**: If you need to iterate over the keys in the `products` dictionary above, you can write `products.keys()` or `products` directly.

```python
for product in products.keys():
    print(product)

# Or

for product in products:
    print(product)
```

Output:

```md
Laptop
Smartphone
Tablet
Headphones
```

- **Iterating Over Key-Value Pairs**: If you need to iterate over the keys and their corresponding values simultaneously, you can iterate over `products.items()`. You get individual tuples with the keys and their corresponding values.

```python
for product in products.items():
    print(product)
```

Output:

```md
('Laptop', 990)
('Smartphone', 600)
('Tablet', 250)
('Headphones', 70)
```

To store the key and value in separate loop variables, you need to separate them with a comma. The first variable stores the key, and the second stores the value.

```python
for product, price in products.items():
    print(product, price)
```

Output:

```md
Laptop 990
Smartphone 600
Tablet 250
Headphones 70
```

- **Filtering a Dictionary**: Loop over `items()` and add matching key-value pairs to a new dictionary. For a case-insensitive search through string keys, compare lowercase versions of the query and each key.

```python
contacts = {'Maria': {'phone': '555-0101'}, 'James': {'phone': '555-0102'}}
query = 'AR'
results = {}

for name, details in contacts.items():
    if query.lower() in name.lower():
        results[name] = details

print(results)  # {'Maria': {'phone': '555-0101'}}
```

- **Counting with a Dictionary**: Use `get(key, 0)` to retrieve the current count or start at zero when a key is missing, then add one.

```python
groups = ['work', 'friends', 'work']
counts = {}

for group in groups:
    counts[group] = counts.get(group, 0) + 1

print(counts)  # {'work': 2, 'friends': 1}
```

## Sets

- **Sets**: Sets are built-in data structures in Python that do not allow duplicate values. Sets are mutable and unordered, which means that their elements are not stored in any specific order, so you cannot use indices or keys to access them. Numbers, strings, and tuples of numbers and strings can be set elements, but a tuple that contains a list can't.

- **Defining a Set**: To define a set, you need to write its elements within curly brackets and separate them with commas.

```python
my_set = {1, 2, 3, 4, 5}
```

- **Defining an Empty Set**: If you need to define an empty set, you must use the `set()` function. Only writing empty curly braces will automatically create a dictionary.

```python
set() # Set
{}    # Dictionary
```

## Common Set Methods

- **`add()` Method**: You can add an element to a set with the `add()` method, passing the new element as an argument.

```python
my_set.add(6)
```

- **`remove()` and `discard()` Methods**: To remove an element from a set, you can either use the `remove()` method or the `discard()` method, passing the element you want to remove as an argument. The `remove()` method will raise a `KeyError` if the element is not found while the `discard()` method will not.

```python
my_set.remove(4)
my_set.discard(4)
```

- **`clear()` Method**: The `clear()` method removes all the elements from the set.

```python
my_set.clear()
```

## Mathematical Set Operations

- **`issubset()` and `issuperset()` Methods**: The `issubset()` and the `issuperset()` methods check if a set is a subset or superset of another set, respectively.

```python
my_set = {1, 2, 3, 4, 5}
your_set = {2, 3, 4, 5}

print(your_set.issubset(my_set)) # True
print(my_set.issuperset(your_set)) # True
```

- **`isdisjoint()` Method**: The `isdisjoint()` method checks if two sets are disjoint, if they don't have elements in common.

```python
my_set = {1, 2, 3}
your_set = {4, 5, 6}

print(my_set.isdisjoint(your_set)) # True
```

- **Union Operator (`|`)**: The union operator `|` returns a new set with all the elements from both sets.

```python
my_set = {1, 2, 3}
your_set = {4, 5, 6}

my_set | your_set # {1, 2, 3, 4, 5, 6}
```

- **Intersection Operator (`&`)**: The intersection operator `&` returns a new set with only the elements that the sets have in common.

```python
my_set = {1, 2, 3, 4, 5}
your_set = {2, 3, 4, 6}

my_set & your_set # {2, 3, 4}
```

- **Difference Operator (`-`)**: The difference operator `-` returns a new set with the elements of the first set that are not in the other set.

```python
my_set = {1, 2, 3, 4, 5}
your_set = {2, 3, 4, 6}

my_set - your_set # {1, 5}
```

- **Symmetric Difference Operator (`^`)**: The symmetric difference operator `^` returns a new set with the elements that are either in the first or the second set, but not both.

```python
my_set = {1, 2, 3, 4, 5}
your_set = {2, 3, 4, 6}

my_set ^ your_set # {1, 5, 6}
```

- **Compound Set Operators**: The operators `|=`, `&=`, `-=`, and `^=` perform the union, intersection, difference, and symmetric difference operations, but they update the existing set instead of creating a new one.

```python
my_set = {1, 2, 3}

my_set |= {3, 4}          # {1, 2, 3, 4}
my_set &= {2, 3, 4, 5}    # {2, 3, 4}
my_set -= {4}             # {2, 3}
my_set ^= {3, 5}          # {2, 5}
```

- **`in` Operator**: You can check if an element is in a set or not with the `in` operator.

```python
my_set = {1, 2, 3, 4, 5}

print(5 in my_set) # True
```

# --assignment--

Review the Dictionaries and Sets topics and concepts.
