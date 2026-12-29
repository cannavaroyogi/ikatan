package invitation

import "testing"

func TestStoryOptions(t *testing.T) {
	ok := []func(c *Content){
		func(c *Content) {},
		func(c *Content) { c.StoryPet = "dog" },
		func(c *Content) { c.StoryPet = "none" },
		func(c *Content) { c.StoryScenes = []string{"rumah", "langit"} },
		func(c *Content) { c.StoryScenes = []string{"langit", "taman", "rumah"} },
	}
	for i, f := range ok {
		c := DefaultContent("A", "B")
		f(&c)
		if errs := c.Validate(false); errs["story_pet"] != "" || errs["story_scenes"] != "" {
			t.Fatalf("case %d should be valid: %v", i, errs)
		}
	}
	bad := map[string]func(c *Content){
		"story_pet":    func(c *Content) { c.StoryPet = "dragon" },
		"story_scenes": func(c *Content) { c.StoryScenes = []string{"langit", "langit"} },
	}
	for field, f := range bad {
		c := DefaultContent("A", "B")
		f(&c)
		if c.Validate(false)[field] == "" {
			t.Fatalf("%s should be rejected", field)
		}
	}
	c := DefaultContent("A", "B")
	c.StoryScenes = []string{"pantai"}
	if c.Validate(false)["story_scenes"] == "" {
		t.Fatal("unknown shot should be rejected")
	}
}
