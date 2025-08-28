using ARMCustomAPI.Data;
using ARMCustomAPI.Data._5D;
using ARMCustomAPI.Services;
using ARMCustomAPI.Services._5D;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ARMCustomAPI.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class TagDetailsController : ControllerBase
    {
        private readonly ILogger<TagDetailsController> _logger;
        private readonly TagDataService _tagDataService;

        public TagDetailsController(ILogger<TagDetailsController> logger, TagDataService tagDataService)
        {
            _logger = logger;
            _tagDataService = tagDataService;
        }

        [AllowAnonymous]
        [HttpGet]
        public async Task<ActionResult<List<FGIP_5D_TAG>>> GetAllTagData(string config, string discipline, string category = "")
        {
            var data = new List<FGIP_5D_TAG>();

            if (!string.IsNullOrEmpty(category))
            {
                data = await _tagDataService.GetTagsDataByConfigAndDisciplineAndCategory(config, discipline, category);
            }
            else
            {
                data = await _tagDataService.GetTagsDataByConfigAndDiscipline(config, discipline);
            }

            return Ok(data);
        }

        [AllowAnonymous]
        [HttpGet("paged")]
        public async Task<ActionResult<List<FGIP_5D_TAG>>> GetAllTagPagingData(string config, string discipline, string category = "", int pageNumber = 1, int pageSize = 100)
        {
            if (pageNumber <= 0) pageNumber = 1;
            if (pageSize <= 0) pageSize = 100;

            var data = new List<FGIP_5D_TAG>();

            if (!string.IsNullOrEmpty(category))
            {
                data = await _tagDataService.GetTagsDataByConfigAndDisciplineAndCategory(config, discipline, category);
            }
            else
            {
                data = await _tagDataService.GetTagsDataByConfigAndDiscipline(config, discipline);
            }
            

            // Calculate the total number of items to skip
            var skip = (pageNumber - 1) * pageSize;

            // Use LINQ to skip the appropriate number of items and take the page size
            var pagedData = data.Skip(skip).Take(pageSize).ToList();

            // Optionally, you can include additional metadata in the response, such as total count
            var totalItems = data.Count();
            var totalPages = (int)Math.Ceiling(totalItems / (double)pageSize);

            // Return the paged data along with metadata
            var response = new
            {
                TotalItems = totalItems,
                PageNumber = pageNumber,
                PageSize = pageSize,
                TotalPages = totalPages,
                Data = pagedData
            };

            return Ok(response);
        }
    }
}
