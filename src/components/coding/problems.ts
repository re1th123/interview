import type { CodingProblem } from '../../types';

/**
 * Built-in problem templates for the Coding Round Module.
 * Starter code is injected into the Monaco editor when a problem is selected.
 */
export const BUILT_IN_PROBLEMS: CodingProblem[] = [
  {
    id: 'two-sum',
    title: 'Two Sum',
    difficulty: 'easy',
    tags: ['Array', 'Hash Map'],
    description: `Given an array of integers \`nums\` and an integer \`target\`, return the **indices** of the two numbers that add up to the target.

You may assume that each input has exactly one solution, and you may not use the same element twice.

Return the answer in any order.`,
    exampleInput: `nums = [2, 7, 11, 15]\ntarget = 9`,
    exampleOutput: `[0, 1]  // nums[0] + nums[1] = 2 + 7 = 9`,
    constraints: `• 2 ≤ nums.length ≤ 10⁴\n• -10⁹ ≤ nums[i] ≤ 10⁹\n• -10⁹ ≤ target ≤ 10⁹\n• Exactly one valid answer exists`,
    starterCode: {
      python: `def two_sum(nums: list[int], target: int) -> list[int]:
    # Your solution here
    pass

# Test
print(two_sum([2, 7, 11, 15], 9))   # Expected: [0, 1]
print(two_sum([3, 2, 4], 6))         # Expected: [1, 2]
`,
      javascript: `/**
 * @param {number[]} nums
 * @param {number} target
 * @return {number[]}
 */
function twoSum(nums, target) {
  // Your solution here
}

// Test
console.log(twoSum([2, 7, 11, 15], 9));  // Expected: [0, 1]
console.log(twoSum([3, 2, 4], 6));        // Expected: [1, 2]
`,
      java: `import java.util.*;

public class Solution {
    public int[] twoSum(int[] nums, int target) {
        // Your solution here
        return new int[]{};
    }

    public static void main(String[] args) {
        Solution sol = new Solution();
        System.out.println(Arrays.toString(sol.twoSum(new int[]{2,7,11,15}, 9)));
        System.out.println(Arrays.toString(sol.twoSum(new int[]{3,2,4}, 6)));
    }
}
`,
      cpp: `#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        // Your solution here
        return {};
    }
};

int main() {
    Solution sol;
    vector<int> nums1 = {2, 7, 11, 15};
    auto res1 = sol.twoSum(nums1, 9);
    cout << "[" << res1[0] << ", " << res1[1] << "]" << endl;
    return 0;
}
`,
    },
  },

  {
    id: 'valid-parentheses',
    title: 'Valid Parentheses',
    difficulty: 'easy',
    tags: ['Stack', 'String'],
    description: `Given a string \`s\` containing only the characters \`(\`, \`)\`, \`{\`, \`}\`, \`[\` and \`]\`, determine if the input string is **valid**.

An input string is valid if:
1. Open brackets must be closed by the same type of brackets.
2. Open brackets must be closed in the correct order.
3. Every close bracket has a corresponding open bracket of the same type.`,
    exampleInput: `s = "()[]{}"`,
    exampleOutput: `true`,
    constraints: `• 1 ≤ s.length ≤ 10⁴\n• s consists of parentheses only: '()[]{}''`,
    starterCode: {
      python: `def is_valid(s: str) -> bool:
    # Your solution here
    pass

# Test
print(is_valid("()"))      # True
print(is_valid("()[]{}" )) # True
print(is_valid("(]"))      # False
print(is_valid("([)]"))    # False
`,
      javascript: `/**
 * @param {string} s
 * @return {boolean}
 */
function isValid(s) {
  // Your solution here
}

// Test
console.log(isValid("()"));      // true
console.log(isValid("()[]{}"));  // true
console.log(isValid("(]"));      // false
`,
      java: `import java.util.*;

public class Solution {
    public boolean isValid(String s) {
        // Your solution here
        return false;
    }

    public static void main(String[] args) {
        Solution sol = new Solution();
        System.out.println(sol.isValid("()"));      // true
        System.out.println(sol.isValid("()[]{}"));  // true
        System.out.println(sol.isValid("(]"));      // false
    }
}
`,
      cpp: `#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    bool isValid(string s) {
        // Your solution here
        return false;
    }
};

int main() {
    Solution sol;
    cout << boolalpha << sol.isValid("()") << endl;
    cout << boolalpha << sol.isValid("()[]{}") << endl;
    cout << boolalpha << sol.isValid("(]") << endl;
    return 0;
}
`,
    },
  },

  {
    id: 'fizz-buzz',
    title: 'FizzBuzz',
    difficulty: 'easy',
    tags: ['Math', 'String', 'Simulation'],
    description: `Given an integer \`n\`, return a string array \`answer\` where:
- \`answer[i] == "FizzBuzz"\` if \`i\` is divisible by 3 and 5.
- \`answer[i] == "Fizz"\` if \`i\` is divisible by 3.
- \`answer[i] == "Buzz"\` if \`i\` is divisible by 5.
- \`answer[i] == i\` (as a string) if none of the above conditions are true.`,
    exampleInput: `n = 15`,
    exampleOutput: `["1","2","Fizz","4","Buzz","Fizz","7","8","Fizz","Buzz","11","Fizz","13","14","FizzBuzz"]`,
    constraints: `• 1 ≤ n ≤ 10⁴`,
    starterCode: {
      python: `def fizz_buzz(n: int) -> list[str]:
    # Your solution here
    pass

# Test
print(fizz_buzz(15))
`,
      javascript: `/**
 * @param {number} n
 * @return {string[]}
 */
function fizzBuzz(n) {
  // Your solution here
}

// Test
console.log(fizzBuzz(15));
`,
      java: `import java.util.*;

public class Solution {
    public List<String> fizzBuzz(int n) {
        // Your solution here
        return new ArrayList<>();
    }

    public static void main(String[] args) {
        Solution sol = new Solution();
        System.out.println(sol.fizzBuzz(15));
    }
}
`,
      cpp: `#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<string> fizzBuzz(int n) {
        // Your solution here
        return {};
    }
};

int main() {
    Solution sol;
    auto res = sol.fizzBuzz(15);
    for (auto& s : res) cout << s << " ";
    cout << endl;
    return 0;
}
`,
    },
  },

  {
    id: 'longest-substring',
    title: 'Longest Substring Without Repeating Characters',
    difficulty: 'medium',
    tags: ['Sliding Window', 'Hash Map', 'String'],
    description: `Given a string \`s\`, find the length of the **longest substring** without repeating characters.`,
    exampleInput: `s = "abcabcbb"`,
    exampleOutput: `3  // "abc" has length 3`,
    constraints: `• 0 ≤ s.length ≤ 5 × 10⁴\n• s consists of English letters, digits, symbols and spaces`,
    starterCode: {
      python: `def length_of_longest_substring(s: str) -> int:
    # Your solution here
    pass

# Test
print(length_of_longest_substring("abcabcbb"))  # 3
print(length_of_longest_substring("bbbbb"))      # 1
print(length_of_longest_substring("pwwkew"))     # 3
`,
      javascript: `/**
 * @param {string} s
 * @return {number}
 */
function lengthOfLongestSubstring(s) {
  // Your solution here
}

// Test
console.log(lengthOfLongestSubstring("abcabcbb")); // 3
console.log(lengthOfLongestSubstring("bbbbb"));     // 1
console.log(lengthOfLongestSubstring("pwwkew"));    // 3
`,
      java: `public class Solution {
    public int lengthOfLongestSubstring(String s) {
        // Your solution here
        return 0;
    }

    public static void main(String[] args) {
        Solution sol = new Solution();
        System.out.println(sol.lengthOfLongestSubstring("abcabcbb")); // 3
        System.out.println(sol.lengthOfLongestSubstring("bbbbb"));    // 1
    }
}
`,
      cpp: `#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int lengthOfLongestSubstring(string s) {
        // Your solution here
        return 0;
    }
};

int main() {
    Solution sol;
    cout << sol.lengthOfLongestSubstring("abcabcbb") << endl; // 3
    cout << sol.lengthOfLongestSubstring("bbbbb") << endl;    // 1
    return 0;
}
`,
    },
  },

  {
    id: 'merge-intervals',
    title: 'Merge Intervals',
    difficulty: 'medium',
    tags: ['Array', 'Sorting', 'Intervals'],
    description: `Given an array of \`intervals\` where \`intervals[i] = [startᵢ, endᵢ]\`, merge all overlapping intervals, and return an array of the non-overlapping intervals that cover all the intervals in the input.`,
    exampleInput: `intervals = [[1,3],[2,6],[8,10],[15,18]]`,
    exampleOutput: `[[1,6],[8,10],[15,18]]`,
    constraints: `• 1 ≤ intervals.length ≤ 10⁴\n• intervals[i].length == 2\n• 0 ≤ startᵢ ≤ endᵢ ≤ 10⁴`,
    starterCode: {
      python: `def merge(intervals: list[list[int]]) -> list[list[int]]:
    # Your solution here
    pass

# Test
print(merge([[1,3],[2,6],[8,10],[15,18]]))  # [[1,6],[8,10],[15,18]]
print(merge([[1,4],[4,5]]))                  # [[1,5]]
`,
      javascript: `/**
 * @param {number[][]} intervals
 * @return {number[][]}
 */
function merge(intervals) {
  // Your solution here
}

// Test
console.log(merge([[1,3],[2,6],[8,10],[15,18]])); // [[1,6],[8,10],[15,18]]
console.log(merge([[1,4],[4,5]]));                 // [[1,5]]
`,
      java: `import java.util.*;

public class Solution {
    public int[][] merge(int[][] intervals) {
        // Your solution here
        return new int[][]{};
    }

    public static void main(String[] args) {
        Solution sol = new Solution();
        System.out.println(Arrays.deepToString(
            sol.merge(new int[][]{{1,3},{2,6},{8,10},{15,18}})));
    }
}
`,
      cpp: `#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    vector<vector<int>> merge(vector<vector<int>>& intervals) {
        // Your solution here
        return {};
    }
};

int main() {
    Solution sol;
    vector<vector<int>> intervals = {{1,3},{2,6},{8,10},{15,18}};
    auto res = sol.merge(intervals);
    for (auto& v : res) cout << "[" << v[0] << "," << v[1] << "] ";
    cout << endl;
    return 0;
}
`,
    },
  },

  {
    id: 'word-search',
    title: 'Word Search',
    difficulty: 'hard',
    tags: ['Backtracking', 'Matrix', 'DFS'],
    description: `Given an \`m × n\` grid of characters \`board\` and a string \`word\`, return \`true\` if \`word\` exists in the grid.

The word can be constructed from letters of sequentially adjacent cells, where adjacent cells are horizontally or vertically neighboring. The same letter cell may not be used more than once.`,
    exampleInput: `board = [["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]]\nword = "ABCCED"`,
    exampleOutput: `true`,
    constraints: `• m == board.length\n• n == board[i].length\n• 1 ≤ m, n ≤ 6\n• 1 ≤ word.length ≤ 15\n• board and word consist of only lowercase and uppercase English letters`,
    starterCode: {
      python: `def exist(board: list[list[str]], word: str) -> bool:
    # Your solution here
    pass

# Test
board = [["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]]
print(exist(board, "ABCCED"))  # True
print(exist(board, "SEE"))     # True
print(exist(board, "ABCB"))    # False
`,
      javascript: `/**
 * @param {character[][]} board
 * @param {string} word
 * @return {boolean}
 */
function exist(board, word) {
  // Your solution here
}

// Test
const board = [["A","B","C","E"],["S","F","C","S"],["A","D","E","E"]];
console.log(exist(board, "ABCCED")); // true
console.log(exist(board, "SEE"));    // true
console.log(exist(board, "ABCB"));   // false
`,
      java: `public class Solution {
    public boolean exist(char[][] board, String word) {
        // Your solution here
        return false;
    }

    public static void main(String[] args) {
        Solution sol = new Solution();
        char[][] board = {{'A','B','C','E'},{'S','F','C','S'},{'A','D','E','E'}};
        System.out.println(sol.exist(board, "ABCCED")); // true
        System.out.println(sol.exist(board, "SEE"));    // true
        System.out.println(sol.exist(board, "ABCB"));   // false
    }
}
`,
      cpp: `#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    bool exist(vector<vector<char>>& board, string word) {
        // Your solution here
        return false;
    }
};

int main() {
    Solution sol;
    vector<vector<char>> board = {{'A','B','C','E'},{'S','F','C','S'},{'A','D','E','E'}};
    cout << boolalpha << sol.exist(board, "ABCCED") << endl; // true
    cout << boolalpha << sol.exist(board, "SEE") << endl;    // true
    cout << boolalpha << sol.exist(board, "ABCB") << endl;   // false
    return 0;
}
`,
    },
  },
];
