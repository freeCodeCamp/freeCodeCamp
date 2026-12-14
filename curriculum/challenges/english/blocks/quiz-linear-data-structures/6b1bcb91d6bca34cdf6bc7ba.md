---
id: 6b1bcb91d6bca34cdf6bc7ba
title: Linear Data Structures Quiz
challengeType: 8
dashedName: quiz-linear-data-structures
---

# --description--

To pass the quiz, you must correctly answer at least 18 of the 20 questions below.

# --quizzes--

## --quiz--

### --question--

#### --text--

What is the key difference between dynamic arrays and static arrays?

#### --distractors--

Dynamic arrays store values of different types; static arrays cannot.

---

Static arrays allow access by index; dynamic arrays must be traversed from the first element.

---

Dynamic arrays are faster than static arrays for every operation.

#### --answer--

Dynamic arrays can grow or shrink by resizing; static arrays have a fixed size.

### --question--

#### --text--

Why does accessing an element of a static array by index take `O(1)` time?

#### --distractors--

The array is sorted, so the element can be found with a binary search.

---

Each element stores a reference to the element at the next index.

---

The array is traversed from the first element until the index is reached.

#### --answer--

Elements are stored in adjacent memory locations, so the location of any element can be calculated from the first element and the index.

### --question--

#### --text--

When is a static array a better choice than a dynamic array?

#### --distractors--

When elements will be frequently inserted and deleted.

---

When the number of elements is unknown and changes over time.

---

When elements need to be inserted in the middle of the array.

#### --answer--

When the number of elements is known in advance and will remain fixed, so resizing is unnecessary.

### --question--

#### --text--

What typically happens when you append an element to a dynamic array that is already full?

#### --distractors--

An error is raised because the array has reached its maximum size.

---

A new block is added for the new element only, without copying the existing elements, so the append takes constant time.

---

The array is resized to a larger block, which takes constant time for that append.

#### --answer--

The array is resized to a larger block, which takes linear time for that append.

### --question--

#### --text--

In a dynamic array, what is the worst-case time complexity of inserting an element at index `i` (not at the end)?

#### --distractors--

`O(1)`

---

`O(log n)`

---

`O(n²)`

#### --answer--

`O(n)`

### --question--

#### --text--

What will be printed after running the following code?

```py
numbers = [3, 4, 5, 6]
numbers.insert(1, 10)
numbers.pop()
print(numbers)
```

#### --distractors--

`[3, 4, 5, 6]`

---

`[10, 4, 5, 6]`

---

`[3, 10, 5, 6]`

#### --answer--

`[3, 10, 4, 5]`

### --question--

#### --text--

Which of the following best describes a stack?

#### --distractors--

A First In, First Out (FIFO) structure with removals at the front.

---

A structure where any element can be removed using its index.

---

A structure where elements are added at the top and removed from the bottom.

#### --answer--

A Last In, First Out (LIFO) structure with push and pop at the top.

### --question--

#### --text--

Which operation is used to remove an element from a stack?

#### --distractors--

Push

---

Dequeue

---

Peek

#### --answer--

Pop

### --question--

#### --text--

Using a Python list as a stack where the end of the list is the top, what will be printed after running the following code?

```py
stack = []
stack.append(1)
stack.append(2)
stack.pop()
stack.append(3)
print(stack)
```

#### --distractors--

`[1, 2, 3]`

---

`[2, 3]`

---

`[3, 1]`

#### --answer--

`[1, 3]`

### --question--

#### --text--

Which of the following best describes a queue?

#### --distractors--

A Last In, First Out (LIFO) structure with removals at the top.

---

A First In, First Out (FIFO) structure with elements added and removed at the back.

---

A Last In, First Out (LIFO) structure with enqueue at the back and dequeue at the front.

#### --answer--

A First In, First Out (FIFO) structure with enqueue at the back and dequeue at the front.

### --question--

#### --text--

Which operation removes the element at the front of a queue?

#### --distractors--

Push

---

Enqueue

---

Peek

#### --answer--

Dequeue

### --question--

#### --text--

Using a Python list as a queue where the start of the list is the front, what will be printed after running the following code?

```py
queue = []
queue.append('a')
queue.append('b')
queue.append('c')
queue.pop(0)
print(queue[0])
```

#### --distractors--

`a`

---

`c`

---

`['b', 'c']`

#### --answer--

`b`

### --question--

#### --text--

Why does dequeuing with `.pop(0)` take `O(n)` time when a Python list is used as a queue?

#### --distractors--

The whole list has to be searched to find the oldest element.

---

The list is resized to a smaller block every time an element is removed.

---

The list is traversed from the end to reach the first element.

#### --answer--

All the remaining elements have to be relocated to fill the gap at the start of the list.

### --question--

#### --text--

Why does accessing an element by its position in a singly linked list of `n` nodes take `O(n)` time in the worst case?

#### --distractors--

Every node in the list must be visited, even if the k-th node is found earlier.

---

The nodes before the k-th node have to be shifted one position to reach it.

---

The list is traversed from the tail node back to the k-th node.

#### --answer--

You must traverse from the head node to the k-th node one by one.

### --question--

#### --text--

What is the time complexity of inserting a new node at the head of a singly linked list?

#### --distractors--

`O(n)`

---

`O(log n)`

---

`O(n log n)`

#### --answer--

`O(1)`

### --question--

#### --text--

How is the tail node of a singly linked list identified?

#### --distractors--

It is always the node that was most recently added to the list.

---

Its reference to the next node points back to the head node.

---

It is the only node that is directly accessible from the linked list.

#### --answer--

Its reference to the next node is `None`.

### --question--

#### --text--

How is a node removed from the middle of a singly linked list?

#### --distractors--

All the nodes after it are moved one position to the left.

---

Its data is set to `None`, while the node stays connected in the list.

---

The head node is updated to point to the node after the removed one.

#### --answer--

The previous node's reference is updated to point to the node after the removed one.

### --question--

#### --text--

What will be printed after running the following code?

```py
class LinkedList:
    class Node:
        def __init__(self, element):
            self.element = element
            self.next = None

    def __init__(self):
        self.length = 0
        self.head = None

    def add_to_start(self, element):
        node = self.Node(element)
        node.next = self.head
        self.head = node
        self.length += 1

my_list = LinkedList()
my_list.add_to_start('A')
my_list.add_to_start('B')
my_list.add_to_start('C')
print(my_list.head.next.element)
```

#### --distractors--

`A`

---

`C`

---

`None`

#### --answer--

`B`

### --question--

#### --text--

Which feature does a doubly linked list have that a singly linked list does not?

#### --distractors--

Access to any index in `O(1)` time.

---

Inserting a node at the start in `O(1)` time.

---

Removing a node without updating any references.

#### --answer--

References to both the next and previous nodes, enabling backward traversal.

### --question--

#### --text--

What is the main tradeoff of using a doubly linked list instead of a singly linked list?

#### --distractors--

Doubly linked lists must be traversed to the end to add a node there, unlike singly linked lists.

---

Inserting a node at the start of a doubly linked list takes `O(n)` time.

---

Accessing a node by index takes `O(n)` time in a doubly linked list, but `O(1)` in a singly linked list.

#### --answer--

Doubly linked lists require more memory because each node stores two references instead of one.
