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
    public class Civil5DDetailsController : ControllerBase
    {
        private readonly ILogger<Civil5DDetailsController> _logger;
        private readonly Civil5DDataService _civilDataService;

        public Civil5DDetailsController(ILogger<Civil5DDetailsController> logger, Civil5DDataService civil5DDataService)
        {
            _logger = logger;
            _civilDataService = civil5DDataService;
        }

        [AllowAnonymous]
        [HttpGet("chart")]
        public async Task<ActionResult<List<FGIP_5D_CHART>>> GetCivilChartData(string config, string discipline)
        {
            var data = await _civilDataService.Get5DCivilChartDataByConfigAndDiscipline(config, discipline);
            return Ok(data);
        }

        [AllowAnonymous]
        [HttpGet]
        public async Task<ActionResult<List<FGIP_5D_CIVIL>>> GetAllData(string config)
        {
            var data = await _civilDataService.Get5DCivilData(config);
            return Ok(data);
        }

        [AllowAnonymous]
        [HttpGet("{config}/{category}")]
        public async Task<ActionResult<List<FGIP_5D_CIVIL>>> GetDataByConfigAndCategory(string config, string category)
        {
            if (string.IsNullOrEmpty(config) || string.IsNullOrEmpty(category))
            {
                return BadRequest("Config and Category parameters are required.");
            }

            var data = await _civilDataService.Get5DCivilDataByConfigAndCategory(config, category);
            return Ok(data);
        }

        [AllowAnonymous]
        [HttpGet("paged")]
        public async Task<ActionResult<List<FGIP_5D_CIVIL>>> GetAllPagingData(string config, int pageNumber = 1, int pageSize = 100)
        {
            if (pageNumber <= 0) pageNumber = 1;
            if (pageSize <= 0) pageSize = 100;

            var data = await _civilDataService.Get5DCivilData(config);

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
